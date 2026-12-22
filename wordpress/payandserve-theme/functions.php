<?php
/*
 * Pay&Serve LDP CRM, packaged as a theme. The CRM itself is in crm/ (the same code as the
 * "Pay&Serve LDP CRM" plugin). If that plugin is also active, the plugin runs and this theme
 * only sends visitors to it, so both can be installed without clashing.
 */
defined('ABSPATH') || exit;

if (!defined('PSC_VERSION')) {
    define('PSC_VERSION', '1.1.0');
    define('PSC_DB_VERSION', '1');
    define('PSC_THEME_MODE', true);
    define('PSC_DIR', trailingslashit(get_template_directory()) . 'crm/');
    define('PSC_URL', trailingslashit(get_template_directory_uri()) . 'crm/');
    foreach (['helpers', 'install', 'roles', 'settings', 'audit', 'scope', 'auth', 'employees', 'teams', 'customers', 'ui', 'router', 'admin-page'] as $f) {
        require_once PSC_DIR . "includes/$f.php";
    }
    add_action('init', 'psc_maybe_upgrade', 20);
}

// On activation: create the CRM tables and roles, and register the /crm addresses.
add_action('after_switch_theme', function () {
    if (function_exists('psc_activate')) psc_activate();
});

// The whole site is the CRM: every page that is not a CRM page opens the CRM
// (the sign-in page when nobody is signed in). wp-admin is not affected.
add_action('template_redirect', function () {
    if (!function_exists('psc_current_route') || psc_current_route() !== null) return;
    if (is_robots() || is_feed() || is_trackback()) return;
    wp_safe_redirect(psc_url());
    exit;
}, 0);
