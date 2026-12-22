<?php
defined('ABSPATH') || exit;
global $wpdb;
$stats = psc_customer_stats();
$teams = psc_list_teams();
$team = $teams[0] ?? null;
$manager = $wpdb->get_row($wpdb->prepare("SELECT u.display_name, u.user_login FROM " . psc_t('manager_links') . " l JOIN {$wpdb->users} u ON u.ID = l.manager_id WHERE l.telecaller_id = %d AND l.ended_at IS NULL", $me['id']), ARRAY_A);
?>
<header class="hello"><div><p class="muted">Hello, <?php echo psc_h(strtok($me['full_name'], ' ')); ?></p><h1><?php echo psc_h(psc_text('telecaller_title')); ?></h1></div></header>
<?php $summary_title = 'My customers'; $show_people = false; include __DIR__ . '/part-customer-summary.php'; ?>
<div class="grid-2">
  <section class="card"><div class="card-head"><h2>Reporting manager</h2></div>
    <div class="card-body"><?php if ($manager) : ?>
      <p class="person"><span class="avatar"><?php echo psc_h(psc_initials($manager['display_name'])); ?></span><span><strong><?php echo psc_h($manager['display_name']); ?></strong><a href="tel:+91<?php echo esc_attr($manager['user_login']); ?>" class="small"><?php echo psc_h(psc_format_mobile($manager['user_login'])); ?></a></span></p>
    <?php else : ?><p class="muted">No reporting manager yet. Your Admin will assign one.</p><?php endif; ?></div>
  </section>
  <section class="card"><div class="card-head"><h2>Team</h2></div>
    <div class="card-body"><?php if ($team) : ?><p><strong><?php echo psc_h($team['name']); ?></strong></p><?php if ($team['description']) : ?><p class="muted"><?php echo psc_h($team['description']); ?></p><?php endif; ?>
    <?php else : ?><p class="muted">You are not in a team yet.</p><?php endif; ?></div>
  </section>
</div>
