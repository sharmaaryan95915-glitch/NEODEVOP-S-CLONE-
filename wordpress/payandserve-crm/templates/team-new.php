<?php
defined('ABSPATH') || exit;
$managers = psc_people_options('psc_sales_manager');
psc_page_header('New team', '', '', ['teams', 'Teams']);
?>
<section class="card narrow"><div class="card-body">
  <form method="post" class="stack" novalidate>
    <?php psc_nonce_field('psc_team_new'); psc_form_message($errors); ?>
    <?php psc_field('Team name', 'name', psc_input('name', psc_old('name'), ['maxlength' => 80, 'required' => true]), $errors, '', true); ?>
    <?php psc_field('Description', 'description', psc_textarea('description', psc_old('description'), ['maxlength' => 500, 'rows' => 2]), $errors, 'Optional, for example the area it covers.'); ?>
    <?php psc_field('Sales Manager', 'manager_id', psc_select('manager_id', ['' => $managers ? 'Choose later' : 'No Sales Managers yet'] + $managers, psc_old('manager_id')), $errors); ?>
    <div class="form-foot"><button type="submit" class="btn btn-primary">Create team</button></div>
  </form>
</div></section>
