<?php
defined('ABSPATH') || exit;
$p = $person;
$history = psc_person_history($p['id']);
$managers = psc_people_options('psc_sales_manager');
$teams = [];
foreach (psc_list_teams() as $t) if ($t['is_active']) $teams[$t['id']] = $t['name'];
$audit = psc_list_audit(20, 'employee', $p['id']);
$err = fn($name) => $form === $name ? $errors : [];
$msg = fn($name) => $form === $name ? $message : '';
$keep = $_POST;
$posted = fn($name) => $form === $name ? $keep : [];
psc_page_header($p['full_name'], '<span class="line">' . psc_role_badge($p['role']) . psc_active_badge($p['is_active']) . '<span class="muted tabular">' . psc_h(psc_format_mobile($p['mobile'])) . '</span></span>', '', ['employees', 'Employees']);
?>
<?php if (psc_get('created')) : ?><p class="alert alert-ok" role="status">Account created. Share the mobile number and password with <?php echo psc_h($p['full_name']); ?>.</p><?php endif; ?>
<div class="grid-2">
  <section class="card"><div class="card-head"><h2>Details</h2></div><div class="card-body">
    <form method="post" class="stack" novalidate>
      <input type="hidden" name="_form" value="details"><?php psc_nonce_field('psc_employee_details_' . $p['id']); ?>
      <?php psc_form_message($err('details'), $msg('details')); $_POST = $posted('details'); ?>
      <?php psc_field('Full name', 'full_name', psc_input('full_name', psc_old('full_name', $p['full_name']), ['maxlength' => 80, 'required' => true]), $err('details'), '', true); ?>
      <?php psc_field('Mobile number', 'mobile', psc_input('mobile', psc_old('mobile', $p['mobile']), ['type' => 'tel', 'inputmode' => 'numeric', 'maxlength' => 16, 'class' => 'tabular', 'required' => true]), $err('details'), 'Changing it changes how they sign in.', true); ?>
      <?php psc_field('Role', 'role', psc_select('role', PSC_ROLES, psc_old('role', $p['role'])), $err('details'), '', true); $_POST = $keep; ?>
      <div class="form-foot"><button type="submit" class="btn btn-primary">Save details</button></div>
    </form>
  </div></section>

  <div class="stack-lg">
    <section class="card"><div class="card-head"><div><h2>Account access</h2><p class="muted small"><?php echo $p['is_active'] ? 'They can sign in.' : 'They cannot sign in.'; ?></p></div></div><div class="card-body">
      <form method="post" class="stack" novalidate>
        <input type="hidden" name="_form" value="active"><input type="hidden" name="active" value="<?php echo $p['is_active'] ? '0' : '1'; ?>"><?php psc_nonce_field('psc_employee_active_' . $p['id']); ?>
        <?php psc_form_message($err('active'), $msg('active')); ?>
        <?php if ($p['id'] === $me['id']) : ?><p class="muted small">This is your own account.</p>
        <?php else : ?><button type="submit" class="btn <?php echo $p['is_active'] ? 'btn-danger' : 'btn-primary'; ?>"<?php echo $p['is_active'] ? ' data-confirm="Deactivate this account? They will be signed out at once."' : ''; ?>><?php echo $p['is_active'] ? 'Deactivate account' : 'Activate account'; ?></button><?php endif; ?>
      </form>
    </div></section>

    <section class="card"><div class="card-head"><div><h2>Set a new password</h2><p class="muted small">Use this when they forget it. They are signed out everywhere.</p></div></div><div class="card-body">
      <form method="post" class="stack" novalidate>
        <input type="hidden" name="_form" value="password"><?php psc_nonce_field('psc_employee_password_' . $p['id']); ?>
        <?php psc_form_message($err('password'), $msg('password')); ?>
        <?php psc_field('New password', 'password', psc_input('password', '', ['type' => 'text', 'autocomplete' => 'new-password', 'spellcheck' => 'false']), $err('password'), 'At least 8 characters, with letters and a number.'); ?>
        <?php psc_field('Type it again', 'confirm_password', psc_input('confirm_password', '', ['type' => 'text', 'autocomplete' => 'new-password', 'spellcheck' => 'false']), $err('password')); ?>
        <div class="form-foot"><button type="submit" class="btn btn-secondary">Set password</button></div>
      </form>
    </div></section>
  </div>

  <?php if ($p['role'] === 'psc_telecaller') : ?>
  <section class="card"><div class="card-head"><div><h2>Reporting manager</h2><p class="muted small">The Sales Manager this Telecaller reports to.</p></div></div><div class="card-body">
    <form method="post" class="stack" novalidate>
      <input type="hidden" name="_form" value="manager"><?php psc_nonce_field('psc_employee_manager_' . $p['id']); ?>
      <?php psc_form_message($err('manager'), $msg('manager')); ?>
      <?php psc_field('Sales Manager', 'manager_id', psc_select('manager_id', ['' => 'No manager'] + $managers, $p['manager_id'] ?: ''), $err('manager')); ?>
      <div class="form-foot"><button type="submit" class="btn btn-secondary">Save manager</button></div>
    </form>
  </div></section>
  <?php endif; ?>

  <?php if ($p['role'] !== 'psc_admin') : ?>
  <section class="card"><div class="card-head"><div><h2>Team</h2><p class="muted small"><?php echo $p['team_name'] ? 'Currently in ' . psc_h($p['team_name']) . '. Choosing another team transfers them.' : 'Not in a team.'; ?></p></div></div><div class="card-body">
    <form method="post" class="stack" novalidate>
      <input type="hidden" name="_form" value="team"><?php psc_nonce_field('psc_employee_team_' . $p['id']); ?>
      <?php psc_form_message($err('team'), $msg('team')); ?>
      <?php psc_field('Team', 'team_id', psc_select('team_id', ['' => 'Choose a team'] + $teams, $p['team_id'] ?: ''), $err('team')); ?>
      <div class="form-foot"><button type="submit" class="btn btn-secondary">Save team</button></div>
    </form>
  </div></section>
  <?php endif; ?>

  <section class="card"><div class="card-head"><h2>Team history</h2></div>
    <?php if (!$history['teams']) : ?><p class="empty muted">No teams yet.</p><?php else : ?><ul class="list">
      <?php foreach ($history['teams'] as $h) : ?><li><span><strong><?php echo psc_h($h['team_name']); ?></strong><small class="muted"><?php echo psc_h(psc_datetime($h['started_at']) . ' – ' . ($h['ended_at'] ? psc_datetime($h['ended_at']) . ($h['end_reason'] ? ' (' . $h['end_reason'] . ')' : '') : 'now')); ?></small></span></li><?php endforeach; ?>
    </ul><?php endif; ?>
  </section>
  <?php if ($p['role'] === 'psc_telecaller') : ?>
  <section class="card"><div class="card-head"><h2>Manager history</h2></div>
    <?php if (!$history['managers']) : ?><p class="empty muted">No managers yet.</p><?php else : ?><ul class="list">
      <?php foreach ($history['managers'] as $h) : ?><li><span><strong><?php echo psc_h($h['manager_name'] ?: 'Removed user'); ?></strong><small class="muted"><?php echo psc_h(psc_datetime($h['started_at']) . ' – ' . ($h['ended_at'] ? psc_datetime($h['ended_at']) : 'now')); ?></small></span></li><?php endforeach; ?>
    </ul><?php endif; ?>
  </section>
  <?php endif; ?>
  <section class="card"><div class="card-head"><h2>Activity</h2></div>
    <?php if (!$audit) : ?><p class="empty muted">No activity yet.</p><?php else : ?><ul class="list">
      <?php foreach ($audit as $a) : ?><li><span><strong><?php echo psc_h(psc_action_label($a['action'])); ?></strong><small class="muted"><?php echo psc_h(($a['actor_name'] ?: 'System') . ' · ' . psc_datetime($a['created_at'])); ?></small></span></li><?php endforeach; ?>
    </ul><?php endif; ?>
  </section>
</div>
