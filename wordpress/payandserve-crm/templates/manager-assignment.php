<?php
defined('ABSPATH') || exit;
$telecallers = psc_list_people(psc_me(), ['role' => 'psc_telecaller', 'active' => true]);
$managers = ['' => 'No reporting manager'] + psc_people_options('psc_sales_manager');
$unassigned = array_filter($telecallers, fn($t) => !$t['manager_id']);
$show = psc_get('show') === 'unassigned' ? 'unassigned' : 'all';
$rows = $show === 'unassigned' ? $unassigned : $telecallers;
psc_page_header('Manager assignment', 'Who each active Telecaller reports to. Team moves update this automatically; set it here for exceptions.');
psc_form_message($errors, $message);
?>
<div class="seg">
  <a class="chip<?php echo $show === 'all' ? ' active' : ''; ?>" href="<?php echo esc_url(psc_url('manager-assignment')); ?>">All (<?php echo count($telecallers); ?>)</a>
  <a class="chip<?php echo $show === 'unassigned' ? ' active' : ''; ?>" href="<?php echo esc_url(psc_url('manager-assignment', ['show' => 'unassigned'])); ?>">Without a manager (<?php echo count($unassigned); ?>)</a>
</div>
<section class="card">
  <?php if (!$rows) : ?>
    <div class="empty"><h2><?php echo $show === 'unassigned' ? 'Everyone has a manager' : 'No active Telecallers'; ?></h2><p class="muted"><?php echo $show === 'unassigned' ? 'Every active Telecaller has a reporting manager.' : 'Add Telecallers from Employees.'; ?></p></div>
  <?php else : foreach ($rows as $t) : ?>
    <div class="assign-row">
      <div><a href="<?php echo esc_url(psc_url('employees/' . $t['id'])); ?>"><strong><?php echo psc_h($t['full_name']); ?></strong></a><small class="muted block"><?php echo $t['team_name'] ? psc_h($t['team_name']) : 'Not in a team'; ?></small></div>
      <form method="post" data-autosubmit>
        <?php psc_nonce_field('psc_manager_assignment'); ?>
        <input type="hidden" name="telecaller_id" value="<?php echo (int) $t['id']; ?>">
        <?php echo psc_select('manager_id', $managers, (string) ($t['manager_id'] ?: ''), ['id' => 'manager-' . (int) $t['id'], 'aria-label' => 'Reporting manager for ' . $t['full_name']]); ?>
        <button type="submit" class="btn btn-secondary btn-sm">Save</button>
      </form>
    </div>
  <?php endforeach; endif; ?>
</section>
