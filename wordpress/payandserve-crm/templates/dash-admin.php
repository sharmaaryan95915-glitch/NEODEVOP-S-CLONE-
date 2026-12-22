<?php
defined('ABSPATH') || exit;
$counts = psc_count_people();
$teams = psc_list_teams();
$open_teams = array_filter($teams, fn($t) => $t['is_active']);
$no_manager = count(array_filter($open_teams, fn($t) => !$t['manager_id']));
$activity = psc_list_audit(8);
$stats = psc_customer_stats();
?>
<header class="hello">
  <div><p class="muted">Good to see you, <?php echo psc_h(strtok($me['full_name'], ' ')); ?></p><h1><?php echo psc_h(psc_text('admin_title')); ?></h1></div>
  <div class="page-actions"><?php echo psc_button_link('teams/new', 'New team', 'secondary', 'team'); ?><?php echo psc_button_link('employees/new', 'Add employee', 'primary', 'plus'); ?></div>
</header>
<section class="stats">
  <a class="stat" href="<?php echo esc_url(psc_url('employees')); ?>"><span>Active employees</span><strong><?php echo (int) $counts['active']; ?></strong></a>
  <a class="stat" href="<?php echo esc_url(psc_url('employees', ['role' => 'psc_sales_manager'])); ?>"><span>Sales Managers</span><strong><?php echo (int) $counts['psc_sales_manager']; ?></strong></a>
  <a class="stat" href="<?php echo esc_url(psc_url('employees', ['role' => 'psc_telecaller'])); ?>"><span>Telecallers</span><strong><?php echo (int) $counts['psc_telecaller']; ?></strong></a>
  <a class="stat" href="<?php echo esc_url(psc_url('teams')); ?>"><span>Open teams</span><strong><?php echo count($open_teams); ?></strong><?php if ($no_manager) : ?><small class="warn"><?php echo (int) $no_manager; ?> without a manager</small><?php endif; ?></a>
</section>
<div class="grid-2">
  <?php $summary_title = 'Customers'; $show_people = true; include __DIR__ . '/part-customer-summary.php'; ?>
  <section class="card">
    <div class="card-head"><h2>Recent activity</h2><a href="<?php echo esc_url(psc_url('activity')); ?>">Full log</a></div>
    <?php if (!$activity) : ?><p class="empty muted">Changes to employees, teams and customers will be recorded here.</p><?php else : ?>
      <ul class="list">
        <?php foreach ($activity as $a) : ?>
          <li><span><strong><?php echo psc_h(psc_action_label($a['action'])); ?></strong><small class="muted"><?php echo psc_h(($a['actor_name'] ?: 'System') . ' · ' . psc_datetime($a['created_at'])); ?></small></span></li>
        <?php endforeach; ?>
      </ul>
    <?php endif; ?>
  </section>
</div>
