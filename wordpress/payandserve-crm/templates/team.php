<?php
defined('ABSPATH') || exit;
$t = $team;
$members = psc_team_members($t['id'], false);
$current = array_filter($members, fn($m) => !$m['ended_at']);
$past = array_filter($members, fn($m) => $m['ended_at']);
$managers = psc_people_options('psc_sales_manager');
if ($t['manager_id'] && !isset($managers[$t['manager_id']])) $managers = [$t['manager_id'] => $t['manager_name'] . ' (inactive)'] + $managers;
$candidates = [];
foreach (psc_list_people(psc_me(), ['active' => true]) as $p) {
    if ($p['role'] === 'psc_admin' || (int) $p['team_id'] === (int) $t['id']) continue;
    $candidates[$p['id']] = $p['full_name'] . ($p['role'] === 'psc_sales_manager' ? ' (Sales Manager)' : '') . ($p['team_name'] ? ' — now in ' . $p['team_name'] : '');
}
$err = fn($name) => $form === $name ? $errors : [];
$msg = fn($name) => $form === $name ? $message : '';
psc_page_header($t['name'], $t['description'] ? psc_h($t['description']) : '', '', ['teams', 'Teams']);
?>
<?php if (psc_get('created')) : ?><p class="alert alert-ok" role="status">Team created. Add its manager and members below.</p><?php endif; ?>
<div class="grid-2">
  <section class="card"><div class="card-head"><div><h2>Team manager</h2><p class="muted small"><?php echo $t['manager_name'] ? psc_h($t['manager_name']) . ' leads this team.' : 'No manager yet. Pick a Sales Manager to lead this team.'; ?></p></div><a class="btn btn-secondary btn-sm" href="<?php echo esc_url(psc_url('employees/new', ['role' => 'psc_sales_manager'])); ?>"><?php echo psc_icon('plus'); ?>New manager</a></div><div class="card-body">
    <?php if (!$managers) : ?><p class="muted">There are no Sales Managers yet. Use <strong>New manager</strong> to create one, then assign them here.</p>
    <?php else : ?><form method="post" class="stack" novalidate>
      <input type="hidden" name="_form" value="manager"><?php psc_nonce_field('psc_team_manager_' . $t['id']); ?>
      <?php psc_form_message($err('manager'), $msg('manager')); ?>
      <?php psc_field('Sales Manager', 'manager_id', psc_select('manager_id', ['' => 'No manager'] + $managers, $t['manager_id'] ?: ''), $err('manager')); ?>
      <div class="form-foot"><button type="submit" class="btn btn-primary">Assign manager</button></div>
    </form><?php endif; ?>
  </div></section>

  <section class="card"><div class="card-head"><h2>Add a member</h2></div><div class="card-body">
    <?php if (!$t['is_active']) : ?><p class="muted">This team is closed. Open it to add members.</p>
    <?php elseif (!$candidates) : ?><p class="muted">Everyone active is already in this team, or there is nobody to add yet.</p>
    <?php else : ?><form method="post" class="stack" novalidate>
      <input type="hidden" name="_form" value="add"><?php psc_nonce_field('psc_team_add_' . $t['id']); ?>
      <?php psc_form_message($err('add'), $msg('add')); ?>
      <?php psc_field('Person', 'user_id', psc_select('user_id', ['' => 'Choose a person'] + $candidates, ''), $err('add'), 'Someone in another team is transferred, and the move is kept in their history.'); ?>
      <div class="form-foot"><button type="submit" class="btn btn-primary">Add to team</button></div>
    </form><?php endif; ?>
  </div></section>

  <section class="card"><div class="card-head"><h2>Members (<?php echo count($current); ?>)</h2></div>
    <?php psc_form_message($err('remove'), $msg('remove')); ?>
    <?php if (!$current) : ?><p class="empty muted">No members yet.</p><?php else : ?><ul class="list">
      <?php foreach ($current as $m) : ?><li>
        <a class="person" href="<?php echo esc_url(psc_url('employees/' . $m['user_id'])); ?>"><span class="avatar"><?php echo psc_h(psc_initials($m['full_name'])); ?></span><span><strong><?php echo psc_h($m['full_name']); ?></strong><small class="muted">Since <?php echo psc_h(psc_datetime($m['started_at'])); ?></small></span></a>
        <form method="post"><input type="hidden" name="_form" value="remove"><input type="hidden" name="user_id" value="<?php echo (int) $m['user_id']; ?>"><?php psc_nonce_field('psc_team_remove_' . $t['id']); ?><button class="btn btn-ghost btn-sm" type="submit" data-confirm="Remove <?php echo esc_attr($m['full_name']); ?> from this team?">Remove</button></form>
      </li><?php endforeach; ?>
    </ul><?php endif; ?>
  </section>

  <section class="card"><div class="card-head"><h2>Team settings</h2></div><div class="card-body">
    <form method="post" class="stack" novalidate>
      <input type="hidden" name="_form" value="details"><?php psc_nonce_field('psc_team_details_' . $t['id']); ?>
      <?php psc_form_message($err('details'), $msg('details')); ?>
      <?php psc_field('Team name', 'name', psc_input('name', $form === 'details' ? psc_old('name') : $t['name'], ['maxlength' => 80]), $err('details'), '', true); ?>
      <?php psc_field('Description', 'description', psc_textarea('description', $form === 'details' ? psc_old('description') : ($t['description'] ?? ''), ['maxlength' => 500, 'rows' => 2]), $err('details')); ?>
      <label class="check"><input type="checkbox" name="is_active" value="1"<?php checked((int) $t['is_active'], 1); ?>> Team is open</label>
      <?php if (!empty($err('details')['is_active'])) : ?><p class="error"><?php echo psc_h($err('details')['is_active']); ?></p><?php endif; ?>
      <div class="form-foot"><button type="submit" class="btn btn-secondary">Save team</button></div>
    </form>
  </div></section>

  <?php if ($past) : ?>
  <section class="card"><div class="card-head"><h2>Past members</h2></div><ul class="list">
    <?php foreach ($past as $m) : ?><li><span><strong><?php echo psc_h($m['full_name']); ?></strong><small class="muted"><?php echo psc_h(psc_datetime($m['started_at']) . ' – ' . psc_datetime($m['ended_at']) . ' (' . ($m['end_reason'] ?: 'left') . ($m['ended_by_name'] ? ' by ' . $m['ended_by_name'] : '') . ')'); ?></small></span></li><?php endforeach; ?>
  </ul></section>
  <?php endif; ?>
</div>
