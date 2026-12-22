<?php
defined('ABSPATH') || exit;

/*
 * Sign-in with mobile number and password. Passwords are stored only as WordPress
 * password hashes (never the password itself). After 5 wrong passwords an account is
 * locked for 15 minutes. Deactivated accounts cannot sign in, here or at wp-login.php.
 */

const PSC_MAX_FAILURES = 5;
const PSC_LOCK_MINUTES = 15;

function psc_validate_password($pw, $field = 'password') {
    if (strlen($pw) < 8) throw new PSC_Error('Use at least 8 characters.', $field);
    if (strlen($pw) > 72) throw new PSC_Error('Use at most 72 characters.', $field);
    if (!preg_match('/[A-Za-z]/', $pw) || !preg_match('/\d/', $pw)) throw new PSC_Error('Use letters and at least one number.', $field);
}

/** Signs a person in, or throws PSC_Error with a message for the sign-in form. */
function psc_login($mobile_raw, $password) {
    $generic = 'Mobile number or password is incorrect.';
    $mobile = psc_normalize_mobile($mobile_raw);
    if (!$mobile) throw new PSC_Error('Enter your 10-digit mobile number.', 'mobile');
    if ($password === '') throw new PSC_Error('Enter your password.', 'password');

    $user = get_user_by('login', $mobile);
    if (!$user || !psc_user_role($user)) {
        wp_check_password($password, '$P$Bxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'); // similar timing whether or not the number exists
        throw new PSC_Error($generic);
    }
    $locked_until = (int) get_user_meta($user->ID, 'psc_locked_until', true);
    if ($locked_until > time()) {
        $mins = max(1, (int) ceil(($locked_until - time()) / 60));
        throw new PSC_Error("Too many wrong passwords. Try again in $mins " . ($mins === 1 ? 'minute' : 'minutes') . ', or ask your Admin to reset your password.');
    }
    if (!wp_check_password($password, $user->user_pass, $user->ID)) {
        $fails = (int) get_user_meta($user->ID, 'psc_failed_logins', true) + 1;
        if ($fails >= PSC_MAX_FAILURES) {
            update_user_meta($user->ID, 'psc_locked_until', time() + PSC_LOCK_MINUTES * 60);
            update_user_meta($user->ID, 'psc_failed_logins', 0);
            psc_audit('auth.locked', 'employee', $user->ID, [], $user->ID);
            throw new PSC_Error('Too many wrong passwords. Your account is locked for ' . PSC_LOCK_MINUTES . ' minutes.');
        }
        update_user_meta($user->ID, 'psc_failed_logins', $fails);
        psc_audit('auth.login_failed', 'employee', $user->ID, ['attempt' => $fails], $user->ID);
        throw new PSC_Error($generic);
    }
    if (!psc_is_active_user($user->ID)) throw new PSC_Error('This account is deactivated. Contact your Admin.');

    delete_user_meta($user->ID, 'psc_failed_logins');
    delete_user_meta($user->ID, 'psc_locked_until');
    wp_clear_auth_cookie();
    wp_set_current_user($user->ID);
    wp_set_auth_cookie($user->ID, true, is_ssl());
    do_action('wp_login', $user->user_login, $user);
    psc_audit('auth.login', 'employee', $user->ID, [], $user->ID);
    return psc_profile($user->ID);
}

// wp-login.php must apply the same rules to CRM staff.
add_filter('authenticate', function ($user) {
    if ($user instanceof WP_User && psc_user_role($user)) {
        if (!psc_is_active_user($user->ID)) return new WP_Error('psc_inactive', 'This account is deactivated. Contact your Admin.');
        if ((int) get_user_meta($user->ID, 'psc_locked_until', true) > time()) return new WP_Error('psc_locked', 'This account is locked for a few minutes after wrong passwords.');
    }
    return $user;
}, 30);

// CRM staff get their password from their Admin, not by email.
add_filter('allow_password_reset', function ($allow, $user_id) {
    $u = get_user_by('id', $user_id);
    return $u && psc_user_role($u) && !user_can($u, 'manage_options') ? false : $allow;
}, 10, 2);

/** A person changes their own password after confirming the current one. */
function psc_change_own_password($me, $current, $new, $confirm) {
    $user = get_user_by('id', $me['id']);
    if (!wp_check_password($current, $user->user_pass, $user->ID)) throw new PSC_Error('Your current password is not correct.', 'current_password');
    psc_validate_password($new, 'new_password');
    if ($new !== $confirm) throw new PSC_Error('The two passwords do not match.', 'confirm_password');
    if ($new === $current) throw new PSC_Error('Choose a password different from the current one.', 'new_password');
    wp_set_password($new, $user->ID); // also signs out every other device
    psc_audit('employee.password_changed', 'employee', $user->ID);
    wp_set_current_user($user->ID);
    wp_set_auth_cookie($user->ID, true, is_ssl());
}
