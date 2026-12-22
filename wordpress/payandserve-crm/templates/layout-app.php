<?php
defined('ABSPATH') || exit;
$me = psc_me();
$s = psc_settings();
$current = (string) psc_current_route();
$items = psc_nav_items($me['role']);
$is_active = function ($path) use ($current) {
    return $path === '' ? $current === '' : ($current === $path || strpos($current, $path . '/') === 0);
};
$brand = trim($s['company_name'] . ' ' . $s['product_name']);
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
<style><?php echo psc_brand_css(); // validated hex colours only ?></style>
</head>
<body class="crm">
<a class="skip" href="#main">Skip to content</a>
<aside class="sidebar" id="sidebar">
  <button type="button" class="icon-btn drawer-close" data-menu-close aria-label="Close menu"><?php echo psc_icon('close'); ?></button>
  <div class="brand"><img src="<?php echo esc_url(psc_logo_url()); ?>" alt="" width="34" height="34"><span><strong><?php echo psc_h($s['company_name']); ?></strong><small><?php echo psc_h($s['product_name']); ?></small></span></div>
  <nav aria-label="Main">
    <?php foreach ($items as $item) : [$path, $label, $icon] = $item; $soon = !empty($item[4]); ?>
      <a href="<?php echo esc_url(psc_url($path)); ?>" class="<?php echo $is_active($path) ? 'active' : ''; ?>"<?php echo $is_active($path) ? ' aria-current="page"' : ''; ?>><?php echo psc_icon($icon); ?><span class="label"><?php echo psc_h($label); ?></span><?php if ($soon) : ?><span class="soon">Phase 2</span><?php endif; ?></a>
    <?php endforeach; ?>
  </nav>
  <div class="me-wrap">
    <a class="me" href="<?php echo esc_url(psc_url('account')); ?>" title="Account and password">
      <span class="avatar"><?php echo psc_h(psc_initials($me['full_name'])); ?></span>
      <span class="me-text"><strong><?php echo psc_h($me['full_name']); ?></strong><small><?php echo psc_h(psc_role_label($me['role'])); ?></small></span>
      <?php echo psc_icon('key'); ?>
    </a>
    <form method="post" action="<?php echo esc_url(psc_url('logout')); ?>"><?php wp_nonce_field('psc_logout'); ?><button type="submit" class="signout" aria-label="Sign out"><?php echo psc_icon('logout'); ?>Sign out</button></form>
  </div>
</aside>
<div class="topbar">
  <a class="brand brand-dark" href="<?php echo esc_url(psc_url()); ?>" aria-label="Home"><img src="<?php echo esc_url(psc_logo_url()); ?>" alt="" width="30" height="30"><strong><?php echo psc_h($s['company_name']); ?></strong></a>
  <button type="button" class="icon-btn" data-menu-toggle aria-controls="sidebar" aria-expanded="false" aria-label="Open menu"><?php echo psc_icon('menu'); ?></button>
</div>
<div class="scrim" data-menu-close hidden></div>
<main id="main" class="main"><?php echo $content; // built from escaped template output ?></main>
<nav class="bottom-nav" aria-label="Quick">
  <?php foreach (array_filter($items, fn($i) => $i[3]) as [$path, $label, $icon]) : ?>
    <a href="<?php echo esc_url(psc_url($path)); ?>" class="<?php echo $is_active($path) ? 'active' : ''; ?>"><span class="pill"><?php echo psc_icon($icon); ?></span><span><?php echo psc_h($label === 'My profile' ? 'Profile' : ($label === 'My team' ? 'Team' : $label)); ?></span></a>
  <?php endforeach; ?>
</nav>
<script src="<?php echo esc_url(PSC_URL . 'assets/crm.js?v=' . PSC_VERSION); ?>" defer></script>
</body>
</html>
