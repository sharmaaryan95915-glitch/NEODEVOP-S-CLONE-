<?php
defined('ABSPATH') || exit;

/*
 * The three CRM roles are WordPress roles with no WordPress capabilities beyond "read".
 * Staff never use wp-admin; they work at /crm. Website editing stays with WordPress
 * Administrators, who are not CRM staff unless they also have a CRM account.
 */
const PSC_ROLES = [
    'psc_admin'         => 'Admin',
    'psc_sales_manager' => 'Sales Manager',
    'psc_telecaller'    => 'Telecaller',
];

function psc_add_roles() {
    foreach (PSC_ROLES as $role => $label) {
        if (!get_role($role)) add_role($role, "CRM $label", ['read' => true]);
    }
}

function psc_role_label($role) {
    return PSC_ROLES[$role] ?? $role;
}

/** The CRM role of a user, or '' when they are not CRM staff. */
function psc_user_role($user) {
    if (!$user || !$user->exists()) return '';
    foreach ($user->roles as $r) if (isset(PSC_ROLES[$r])) return $r;
    return '';
}

function psc_is_active_user($user_id) {
    return get_user_meta($user_id, 'psc_active', true) !== '0';
}

/** A CRM person as an array, read fresh from the database. */
function psc_profile($user_id) {
    $u = get_user_by('id', (int) $user_id);
    if (!$u) return null;
    $role = psc_user_role($u);
    if (!$role) return null;
    return [
        'id'         => (int) $u->ID,
        'full_name'  => $u->display_name,
        'mobile'     => $u->user_login,
        'role'       => $role,
        'is_active'  => psc_is_active_user($u->ID),
        'created_at' => $u->user_registered,
    ];
}

/** The signed-in CRM person, or null. Inactive people are signed out. */
function psc_me() {
    static $me = false;
    if ($me !== false) return $me;
    $me = null;
    if (!is_user_logged_in()) return null;
    $p = psc_profile(get_current_user_id());
    if ($p && !$p['is_active']) {
        wp_logout();
        return null;
    }
    return $me = $p;
}

// Keep CRM staff out of wp-admin and hide the WordPress toolbar for them.
add_action('admin_init', function () {
    if (wp_doing_ajax()) return;
    $u = wp_get_current_user();
    if (psc_user_role($u) && !user_can($u, 'manage_options')) {
        wp_safe_redirect(psc_url());
        exit;
    }
});
add_filter('show_admin_bar', function ($show) {
    return psc_user_role(wp_get_current_user()) && !current_user_can('manage_options') ? false : $show;
});

// Only Admins create accounts: keep public registration closed while the plugin is active.
add_filter('pre_option_users_can_register', function () { return '0'; });
