<?php defined('ABSPATH') || exit; psc_page_header('My profile'); ?>
<div class="grid-2">
  <section class="card"><div class="card-head"><h2>Your details</h2></div>
    <dl class="details card-body">
      <div><dt>Name</dt><dd><?php echo psc_h($me['full_name']); ?></dd></div>
      <div><dt>Mobile (sign-in)</dt><dd class="tabular"><?php echo psc_h(psc_format_mobile($me['mobile'])); ?></dd></div>
      <div><dt>Role</dt><dd><?php echo psc_role_badge($me['role']); ?></dd></div>
    </dl>
    <p class="muted small card-body">To change your name or number, ask your Admin.</p>
  </section>
  <section class="card"><div class="card-head"><h2>Change password</h2></div><div class="card-body">
    <form method="post" class="stack" novalidate>
      <?php psc_nonce_field('psc_account_password'); psc_form_message($errors, $message); ?>
      <?php psc_field('Current password', 'current_password', psc_input('current_password', '', ['type' => 'password', 'autocomplete' => 'current-password']), $errors); ?>
      <?php psc_field('New password', 'new_password', psc_input('new_password', '', ['type' => 'password', 'autocomplete' => 'new-password']), $errors, 'At least 8 characters, with letters and a number.'); ?>
      <?php psc_field('Type it again', 'confirm_password', psc_input('confirm_password', '', ['type' => 'password', 'autocomplete' => 'new-password']), $errors); ?>
      <div class="form-foot"><button type="submit" class="btn btn-primary">Change password</button></div>
    </form>
  </div></section>
</div>
<form method="post" action="<?php echo esc_url(psc_url('logout')); ?>" class="signout-mobile"><?php wp_nonce_field('psc_logout'); ?><button type="submit" class="btn btn-secondary btn-block"><?php echo psc_icon('logout'); ?>Sign out</button></form>
