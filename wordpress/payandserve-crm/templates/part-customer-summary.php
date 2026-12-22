<?php
defined('ABSPATH') || exit;
// Expects $stats, $summary_title, $show_people
$stages = psc_stages();
?>
<section class="card">
  <div class="card-head">
    <div><h2><?php echo psc_h($summary_title); ?></h2><p class="muted small"><?php echo $stats['total'] ? psc_h($stats['total'] . ' ' . ($stats['total'] === 1 ? 'customer' : 'customers') . ' in total.') : 'No customers yet.'; ?></p></div>
    <?php echo psc_button_link('customers/new', 'Add customer', 'primary btn-sm', 'plus'); ?>
  </div>
  <div class="tiles tiles-2">
    <a class="tile" href="<?php echo esc_url(psc_url('customers', ['due' => 'today'])); ?>"><span class="muted small">Follow up today</span><strong class="big pay"><?php echo (int) $stats['due_today']; ?></strong></a>
    <a class="tile" href="<?php echo esc_url(psc_url('customers', ['due' => 'overdue'])); ?>"><span class="muted small">Overdue</span><strong class="big <?php echo $stats['overdue'] ? 'danger' : 'pay'; ?>"><?php echo (int) $stats['overdue']; ?></strong></a>
  </div>
  <div class="tiles tiles-3">
    <?php foreach ($stages as $k => $st) : if (empty($st['active']) && empty($stats['by_status'][$k])) continue; ?>
      <a class="tile" href="<?php echo esc_url(psc_url('customers', ['status' => $k])); ?>"><span class="muted small"><?php echo psc_h($st['label']); ?></span><strong class="mid"><?php echo (int) ($stats['by_status'][$k] ?? 0); ?></strong></a>
    <?php endforeach; ?>
  </div>
  <?php if (!empty($show_people) && $stats['by_owner']) : ?>
    <div class="table-wrap">
      <table class="table">
        <caption>By person</caption>
        <thead><tr><th scope="col">Name</th><th scope="col" class="num">Total</th><th scope="col" class="num"><?php echo psc_h(psc_stage_label('hot_deal')); ?></th><th scope="col" class="num"><?php echo psc_h(psc_stage_label('converted')); ?></th><th scope="col" class="num">Due</th></tr></thead>
        <tbody>
        <?php foreach (array_slice($stats['by_owner'], 0, 10) as $o) : ?>
          <tr>
            <td><a href="<?php echo esc_url(psc_url('customers', ['owner' => $o['owner_id']])); ?>"><?php echo psc_h($o['owner_name']); ?></a></td>
            <td class="num"><?php echo (int) $o['total']; ?></td><td class="num"><?php echo (int) $o['hot_deal']; ?></td><td class="num"><?php echo (int) $o['converted']; ?></td>
            <td class="num<?php echo $o['due'] ? ' warn strong' : ''; ?>"><?php echo (int) $o['due']; ?></td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</section>
