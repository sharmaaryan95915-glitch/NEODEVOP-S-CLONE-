<?php
defined('ABSPATH') || exit;

add_action('after_setup_theme', function () {
    add_theme_support('wp-block-styles');
    add_theme_support('editor-styles');
    add_editor_style('assets/theme.css');
});

add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style('payandserve', get_theme_file_uri('assets/theme.css'), [], wp_get_theme()->get('Version'));
});

add_action('init', function () {
    register_block_pattern_category('payandserve', ['label' => 'Pay&Serve']);
    register_block_style('core/group', ['name' => 'card', 'label' => 'Card']);
    register_block_style('core/button', ['name' => 'light', 'label' => 'Light']);
});

/** Address of the CRM sign-in page: the CRM plugin's when it is active, otherwise /crm/login. */
function payandserve_crm_login_url() {
    return function_exists('psc_url') ? psc_url('login') : home_url('/crm/login');
}

// Any link written as #staff-login in the editor goes to the CRM sign-in page.
add_filter('render_block', function ($html, $block) {
    if (strpos($html, '#staff-login') === false) return $html;
    return str_replace(['href="#staff-login"', "href='#staff-login'"], 'href="' . esc_url(payandserve_crm_login_url()) . '"', $html);
}, 10, 2);

// On first activation, put the Pay&Serve logo in the Media Library and use it as the site logo,
// so the header shows it at once. Replace it any time in Appearance › Editor (click the logo).
add_action('after_switch_theme', function () {
    if (get_theme_mod('custom_logo') || get_option('site_logo')) return;
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';
    $tmp = wp_tempnam('payandserve-logo.png');
    if (!$tmp || !copy(get_theme_file_path('assets/images/logo.png'), $tmp)) return;
    $id = media_handle_sideload(['name' => 'payandserve-logo.png', 'tmp_name' => $tmp], 0, 'Pay&Serve logo');
    if (is_wp_error($id)) { @unlink($tmp); return; }
    update_option('site_logo', $id);
    set_theme_mod('custom_logo', $id);
    update_option('site_icon', get_option('site_icon') ?: $id);
});
