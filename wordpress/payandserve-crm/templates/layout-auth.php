<?php
defined('ABSPATH') || exit;
$s = psc_settings();
$picture = psc_login_image_url();
$brand = trim($s['company_name'] . ' ' . $s['product_name']);
$logo = '<span class="brand"><img src="' . esc_url(psc_logo_url()) . '" alt="" width="42" height="42"><span><strong>' . psc_h($s['company_name']) . '</strong><small>' . psc_h($s['product_name']) . '</small></span></span>';
$backdrop = $picture ? '<img class="backdrop" src="' . esc_url($picture) . '" alt=""><span class="backdrop-shade"></span>' : '<span class="motif" aria-hidden="true"></span>';
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="<?php echo esc_attr($s['colors']['color_dark']); ?>">
<title><?php echo psc_h($title . ' | ' . $brand); ?></title>
<link rel="icon" href="<?php echo esc_url(psc_logo_url()); ?>">
<link rel="stylesheet" href="<?php echo esc_url(PSC_URL . 'assets/crm.css?v=' . PSC_VERSION); ?>">
<style><?php echo psc_brand_css(); ?></style>
</head>
<body class="crm auth">
<div class="auth-grid">
  <aside class="auth-panel">
    <?php echo $backdrop; ?>
    <div class="auth-panel-inner">
      <?php echo $logo; ?>
      <div>
        <p class="auth-headline"><?php echo psc_h(psc_text('login_headline')); ?></p>
        <p class="auth-sub"><?php echo nl2br(psc_h(psc_text('login_subtext'))); ?></p>
      </div>
      <div class="auth-foot"><span><?php echo psc_h(psc_text('login_footer')); ?></span><?php if (!defined('PSC_THEME_MODE')) : ?><a href="<?php echo esc_url(home_url('/')); ?>">Visit our website</a><?php endif; ?></div>
    </div>
  </aside>
  <main class="auth-main">
    <div class="auth-mobile-head">
      <?php echo $backdrop; ?>
      <div class="auth-panel-inner"><?php echo $logo; ?><p class="auth-welcome"><?php echo psc_h(psc_text('login_welcome')); ?></p></div>
    </div>
    <div class="auth-form-wrap"><div class="auth-form"><?php echo $content; ?></div></div>
  </main>
</div>
<script src="<?php echo esc_url(PSC_URL . 'assets/crm.js?v=' . PSC_VERSION); ?>" defer></script>
</body>
</html>
