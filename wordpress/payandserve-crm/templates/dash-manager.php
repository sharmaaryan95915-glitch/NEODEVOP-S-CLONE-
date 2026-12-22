<?php
defined('ABSPATH') || exit;
$teams = psc_list_teams();
$people = psc_list_people($me, ['role' => 'psc_telecaller', 'active' => true]);
$stats = psc_customer_stats();
?>
<header class="hello"><div><p class="muted">Hello, <?php echo psc_h(strtok($me['full_name'], ' ')); ?></p><h1><?php echo psc_h(psc_text('manager_title')); ?></h1></div></header>
<section class="stats">
  <div class="stat"><span>Teams you lead</span><strong><?php echo count($teams); ?></strong></div>
  <a class="stat" href="<?php echo esc_url(psc_url('team')); ?>"><span>Telecallers</span><strong><?php echo count($people); ?></strong></a>
  <a class="stat" href="<?php echo esc_url(psc_url('customers', ['due' => 'today'])); ?>"><span>Follow-ups today</span><strong><?php echo (int) $stats['due_today']; ?></strong></a>
</section>
<?php $summary_title = 'Team customers'; $show_people = true; include __DIR__ . '/part-customer-summary.php'; ?>
<?php if (!$teams) : ?>
  <section class="card empty"><h2>You are not leading a team yet</h2><p class="muted">Your Admin will assign you a team. It will appear here.</p></section>
<?php endif; ?>
