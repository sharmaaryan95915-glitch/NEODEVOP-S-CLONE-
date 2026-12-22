<?php defined('ABSPATH') || exit; ?>
<h1>Sign in</h1>
<p class="muted lead"><?php echo psc_h(psc_text('login_hint')); ?></p>
<?php if (psc_get('reason') === 'inactive') : ?><p class="alert alert-error" role="alert">This account is deactivated. Contact your Admin.</p><?php endif; ?>
<?php if (psc_get('signed_out')) : ?><p class="alert alert-ok" role="status">You are signed out.</p><?php endif; ?>
<?php if (!empty($errors['_form'])) : ?><p class="alert alert-error" role="alert"><?php echo psc_h($errors['_form']); ?></p><?php endif; ?>
<form method="post" class="stack" novalidate>
  <?php psc_nonce_field('psc_login'); ?>
  <?php psc_field('Mobile number', 'mobile', '<div class="prefix-input"><span class="prefix">+91</span>' . psc_input('mobile', psc_old('mobile'), ['type' => 'tel', 'inputmode' => 'numeric', 'autocomplete' => 'username', 'placeholder' => '98765 43210', 'maxlength' => 16, 'required' => true, 'class' => 'tabular']) . '</div>', $errors, '', true); ?>
  <?php psc_field('Password', 'password', '<div class="password">' . psc_input('password', '', ['type' => 'password', 'autocomplete' => 'current-password', 'required' => true]) . '<button type="button" class="eye" data-toggle-password aria-label="Show password"><span data-eye="on">' . psc_icon('eye') . '</span><span data-eye="off" hidden>' . psc_icon('eye-off') . '</span></button></div>', $errors, '', true); ?>
  <button type="submit" class="btn btn-primary btn-block">Sign in</button>
  <p class="forgot"><a href="<?php echo esc_url(psc_url('forgot-password')); ?>">Forgot your password?</a></p>
</form>
