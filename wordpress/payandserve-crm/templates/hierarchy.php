<?php
defined('ABSPATH') || exit;
$people = psc_list_people(psc_me(), ['active' => true]);
$teams = array_filter(psc_list_teams(), fn($t) => $t['is_active']);
$by_role = fn($r) => array_filter($people, fn($p) => $p['role'] === $r);
$admins = $by_role('psc_admin');
$managers = $by_role('psc_sales_manager');
$telecallers = $by_role('psc_telecaller');
$manager_ids = array_map('intval', array_column($managers, 'id'));
$orphans = array_filter($telecallers, fn($t) => !$t['manager_id'] || !in_array((int) $t['manager_id'], $manager_ids, true));
$teamless = array_filter($teams, fn($t) => !$t['manager_id']);
$person = function ($p) {
    return '<a class="person" href="' . esc_url(psc_url('employees/' . $p['id'])) . '"><span class="avatar">' . psc_h(psc_initials($p['full_name'])) . '</span>' . psc_h($p['full_name']) . ($p['role'] !== 'psc_telecaller' ? ' ' . psc_role_badge($p['role']) : '') . '</a>';
};
psc_page_header('Reporting hierarchy', 'Active employees by reporting line: Admins, then Sales Managers, their teams and the Telecallers who report to them.');
?>
<section class="card"><div class="card-body">
  <h2 style="margin-bottom:12px">Admins</h2>
  <div class="people-row"><?php foreach ($admins as $a) echo $person($a); ?></div>
</div></section>
<?php foreach ($managers as $m) :
  $led = array_filter($teams, fn($t) => (int) $t['manager_id'] === (int) $m['id']);
  $reports = array_filter($telecallers, fn($t) => (int) $t['manager_id'] === (int) $m['id']); ?>
  <section class="card">
    <div class="tree-head">
      <span class="avatar"><?php echo psc_h(psc_initials($m['full_name'])); ?></span>
      <div class="grow"><a class="display strong" href="<?php echo esc_url(psc_url('employees/' . $m['id'])); ?>"><?php echo psc_h($m['full_name']); ?></a>
        <small class="muted block"><?php echo $led ? psc_h(implode(', ', array_column($led, 'name'))) : 'No team'; ?></small></div>
      <span class="muted small tabular"><?php echo count($reports) . (count($reports) === 1 ? ' Telecaller' : ' Telecallers'); ?></span>
    </div>
    <?php if (!$reports) : ?><p class="card-body muted small">No Telecallers report to this manager.</p>
    <?php else : ?><ul class="tree"><?php foreach ($reports as $t) : ?>
      <li><a href="<?php echo esc_url(psc_url('employees/' . $t['id'])); ?>"><strong><?php echo psc_h($t['full_name']); ?></strong></a><small class="muted block"><?php echo $t['team_name'] ? psc_h($t['team_name']) : 'Not in a team'; ?></small></li>
    <?php endforeach; ?></ul><?php endif; ?>
  </section>
<?php endforeach; ?>
<?php if (!$managers) : ?><section class="card"><div class="empty"><h2>No Sales Managers yet</h2><p class="muted">Add a Sales Manager from Employees, then assign Telecallers to them.</p></div></section><?php endif; ?>
<?php if ($orphans || $teamless) : ?>
  <section class="card" style="border-color:color-mix(in srgb, var(--warn) 40%, transparent)"><div class="card-body">
    <h2>Needs attention</h2>
    <?php if ($orphans) : ?><p class="muted small" style="margin:4px 0 12px">Telecallers without an active reporting manager.</p><div class="people-row"><?php foreach ($orphans as $t) echo $person($t); ?></div><?php endif; ?>
    <?php if ($teamless) : ?><p class="muted small" style="margin-top:16px">Teams without a manager:
      <?php echo implode(', ', array_map(fn($t) => '<a class="strong" href="' . esc_url(psc_url('teams/' . $t['id'])) . '">' . psc_h($t['name']) . '</a>', $teamless)); ?></p><?php endif; ?>
  </div></section>
<?php endif; ?>
