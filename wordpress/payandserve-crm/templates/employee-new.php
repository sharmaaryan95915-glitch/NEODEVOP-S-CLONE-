<?php
defined('ABSPATH') || exit;
$preset = psc_get('role');
$role = psc_old('role', isset(PSC_ROLES[$preset]) ? $preset : 'psc_telecaller');
$teams = [];
foreach (psc_list_teams() as $t) if ($t['is_active']) $teams[$t['id']] = $t['name'];
$managers = psc_people_options('psc_sales_manager');
psc_page_header($preset === 'psc_sales_manager' ? 'Add Sales Manager' : 'Add employee', 'They sign in with this mobile number and the password you set. Share the password with them in person.', '', ['employees', 'Employees']);
?>
<section class="card narrow"><div class="card-body">
  <form method="post" class="stack" novalidate>
    <?php psc_nonce_field('psc_employee_new'); psc_form_message($errors); ?>
    <div class="grid-fields">
      <?php psc_field('Full name', 'full_name', psc_input('full_name', psc_old('full_name'), ['maxlength' => 80, 'autocomplete' => 'off', 'required' => true]), $errors, '', true); ?>
      <?php psc_field('Mobile number', 'mobile', psc_input('mobile', psc_old('mobile'), ['type' => 'tel', 'inputmode' => 'numeric', 'maxlength' => 16, 'placeholder' => '10-digit mobile number', 'class' => 'tabular', 'required' => true]), $errors, 'Used to sign in.', true); ?>
    </div>
    <?php psc_field('Role', 'role', psc_select('role', PSC_ROLES, $role, ['data-role-select' => '1']), $errors, '', true); ?>
    <?php psc_field('Password', 'password', psc_input('password', '', ['type' => 'text', 'autocomplete' => 'new-password', 'spellcheck' => 'false', 'required' => true]), $errors, 'At least 8 characters, with letters and a number.', true); ?>
    <div data-for-role="psc_telecaller"><?php psc_field('Reporting manager', 'manager_id', psc_select('manager_id', ['' => $managers ? 'None for now' : 'No Sales Managers yet'] + $managers, psc_old('manager_id')), $errors); ?></div>
    <div data-for-role="psc_telecaller psc_sales_manager"><?php psc_field('Team', 'team_id', psc_select('team_id', ['' => $teams ? 'None for now' : 'No teams yet'] + $teams, psc_old('team_id')), $errors); ?></div>
    <div class="form-foot"><button type="submit" class="btn btn-primary">Create account</button></div>
  </form>
</div></section>
