<?php
defined('ABSPATH') || exit;
$f = ['q' => psc_get('q'), 'status' => psc_get('status'), 'rating' => psc_get('rating'), 'owner' => psc_get('owner'), 'due' => psc_get('due')];
$customers = psc_list_customers($f);
$stats = psc_customer_stats();
$owners = psc_assignable_owners();
$sees_others = $me['role'] !== 'psc_telecaller';
$filtered = (bool) array_filter($f);
$chip = function ($patch) use ($f) {
    return psc_url('customers', array_filter(array_merge($f, $patch)));
};
$chips = [
    ['All', ['status' => '', 'due' => ''], !$f['status'] && !$f['due'], $stats['total']],
    ['Due today', ['due' => 'today', 'status' => ''], $f['due'] === 'today', $stats['due_today']],
    ['Overdue', ['due' => 'overdue', 'status' => ''], $f['due'] === 'overdue', $stats['overdue']],
];
foreach (psc_stages() as $k => $st) {
    if (empty($st['active']) && empty($stats['by_status'][$k])) continue;
    $chips[] = [$st['label'], ['status' => $k, 'due' => ''], $f['status'] === $k, $stats['by_status'][$k] ?? 0];
}
$desc = ['psc_telecaller' => 'Everyone you are calling. Follow-ups due today come first.', 'psc_sales_manager' => 'Your customers and your Telecallers’ customers.', 'psc_admin' => 'Every customer in the CRM.'][$me['role']];
psc_page_header('Customers', psc_h($desc), psc_button_link('customers/new', 'Add customer', 'primary', 'plus'));
?>
<section class="card">
  <form class="filters" method="get" action="<?php echo esc_url(psc_url('customers')); ?>" role="search">
    <?php if (!get_option('permalink_structure')) : ?><input type="hidden" name="psc_route" value="customers"><?php endif; ?>
    <div class="search"><?php echo psc_icon('search'); ?><input name="q" value="<?php echo esc_attr($f['q']); ?>" placeholder="Name, mobile or district" aria-label="Search customers"></div>
    <?php echo psc_select('rating', ['' => 'Any rating', '5' => '5 stars', '4' => '4+ stars', '3' => '3+ stars', '2' => '2+ stars', '1' => '1+ stars'], $f['rating'], ['aria-label' => 'Minimum rating']); ?>
    <?php if ($sees_others) echo psc_select('owner', ['' => 'Everyone', $me['id'] => 'Me'] + array_diff_key($owners, [$me['id'] => 1]), $f['owner'], ['aria-label' => 'Assigned to']); ?>
    <?php if ($f['status']) : ?><input type="hidden" name="status" value="<?php echo esc_attr($f['status']); ?>"><?php endif; ?>
    <?php if ($f['due']) : ?><input type="hidden" name="due" value="<?php echo esc_attr($f['due']); ?>"><?php endif; ?>
    <button class="btn btn-secondary" type="submit">Search</button>
    <?php if ($filtered) : ?><a class="btn btn-ghost" href="<?php echo esc_url(psc_url('customers')); ?>">Clear</a><?php endif; ?>
  </form>
  <nav class="chips" aria-label="Filter by stage">
    <?php foreach ($chips as [$label, $patch, $active, $count]) : ?>
      <a class="chip<?php echo $active ? ' active' : ''; ?>" href="<?php echo esc_url($chip($patch)); ?>"<?php echo $active ? ' aria-current="page"' : ''; ?>><?php echo psc_h($label); ?> <span><?php echo (int) $count; ?></span></a>
    <?php endforeach; ?>
  </nav>
  <p class="count muted small"><?php echo count($customers) . ' ' . (count($customers) === 1 ? 'customer' : 'customers'); ?></p>
  <?php if (!$customers) : ?>
    <div class="empty"><h2><?php echo $filtered ? 'No customers match' : 'No customers yet'; ?></h2>
      <p class="muted"><?php echo $filtered ? 'Try another search or clear the filters.' : 'Add each person you call, with their stage and a star rating.'; ?></p>
      <?php if (!$filtered) echo psc_button_link('customers/new', 'Add your first customer', 'primary', 'plus'); ?></div>
  <?php else : ?>
    <ul class="customer-list">
      <?php foreach ($customers as $c) : ?>
        <li>
          <a class="customer-main" href="<?php echo esc_url(psc_url('customers/' . $c['id'])); ?>">
            <span class="line"><strong><?php echo psc_h($c['full_name']); ?></strong><?php echo psc_stage_badge($c['status']); ?></span>
            <span class="line small"><span class="tabular muted"><?php echo psc_h(psc_format_mobile($c['mobile'])); ?></span><?php echo psc_stars($c['rating']); ?></span>
            <span class="line small">
              <?php if ($c['district']) : ?><span class="muted with-icon"><?php echo psc_icon('pin', 'icon-sm'); ?><?php echo psc_h($c['district']); ?></span><?php endif; ?>
              <?php echo psc_follow_up($c['next_follow_up']); ?>
              <?php if ($sees_others) : ?><span class="muted">· <?php echo psc_h($c['owner_name']); ?></span><?php endif; ?>
            </span>
            <?php if ($c['last_note']) : ?><span class="note small muted">“<?php echo psc_h($c['last_note']); ?>”</span><?php endif; ?>
          </a>
          <a class="call" href="tel:+91<?php echo esc_attr($c['mobile']); ?>" aria-label="Call <?php echo esc_attr($c['full_name']); ?>"><?php echo psc_icon('phone'); ?></a>
        </li>
      <?php endforeach; ?>
    </ul>
  <?php endif; ?>
</section>
