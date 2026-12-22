<?php
defined('ABSPATH') || exit;

/*
 * Employee changes. Only an active Admin may make them; this is checked again here,
 * from the database, for every change (never trusted from the screen).
 */

function psc_require_admin() {
    $me = psc_me();
    $fresh = $me ? psc_profile($me['id']) : null;
    if (!$fresh || !$fresh['is_active'] || $fresh['role'] !== 'psc_admin') throw new PSC_Error('Only an active Admin can do this.');
    return $fresh;
}

function psc_count_active_admins($except = 0) {
    $n = 0;
    foreach (get_users(['role' => 'psc_admin', 'fields' => 'ID']) as $id) {
        if ((int) $id !== (int) $except && psc_is_active_user($id)) $n++;
    }
    return $n;
}

function psc_validate_person_fields($data, $except_id = 0) {
    $name = psc_clean_name($data['full_name'] ?? '');
    if (mb_strlen($name) < 2) throw new PSC_Error('Enter the full name.', 'full_name');
    if (mb_strlen($name) > 80) throw new PSC_Error('Keep the name under 80 characters.', 'full_name');
    $mobile = psc_normalize_mobile($data['mobile'] ?? '');
    if (!$mobile) throw new PSC_Error('Enter a valid 10-digit mobile number.', 'mobile');
    $other = get_user_by('login', $mobile);
    if ($other && (int) $other->ID !== (int) $except_id) throw new PSC_Error('This mobile number is already registered.', 'mobile');
    $role = $data['role'] ?? '';
    if (!isset(PSC_ROLES[$role])) throw new PSC_Error('Choose a role.', 'role');
    return [$name, $mobile, $role];
}

/** Active Sales Manager check, used for reporting lines and team leads. */
function psc_assert_manager($id, $field) {
    $p = psc_profile($id);
    if (!$p || !$p['is_active'] || $p['role'] !== 'psc_sales_manager') throw new PSC_Error('Choose an active Sales Manager.', $field);
}

function psc_create_employee($data) {
    $admin = psc_require_admin();
    [$name, $mobile, $role] = psc_validate_person_fields($data);
    $password = (string) ($data['password'] ?? '');
    psc_validate_password($password);
    $manager_id = (int) ($data['manager_id'] ?? 0);
    $team_id = (int) ($data['team_id'] ?? 0);
    if ($role !== 'psc_telecaller') $manager_id = 0;
    if ($role === 'psc_admin') $team_id = 0;
    if ($manager_id) psc_assert_manager($manager_id, 'manager_id');

    return psc_tx(function () use ($admin, $name, $mobile, $role, $password, $manager_id, $team_id) {
        $id = wp_insert_user([
            'user_login'   => $mobile,
            'user_pass'    => $password,
            'display_name' => $name,
            'nickname'     => $name,
            'first_name'   => $name,
            'role'         => $role,
        ]);
        if (is_wp_error($id)) throw new PSC_Error($id->get_error_message());
        update_user_meta($id, 'psc_active', '1');
        update_user_meta($id, 'psc_created_by', $admin['id']);
        psc_audit('employee.created', 'employee', $id, ['full_name' => $name, 'role' => $role]);
        if ($manager_id) psc_link_manager($id, $manager_id, $admin['id']);
        if ($team_id) psc_place_in_team($team_id, $id, $admin['id']);
        return $id;
    });
}

function psc_update_employee($id, $data) {
    $admin = psc_require_admin();
    $old = psc_profile($id);
    if (!$old) throw new PSC_Error('Employee not found.');
    [$name, $mobile, $role] = psc_validate_person_fields($data, $id);

    psc_tx(function () use ($admin, $old, $id, $name, $mobile, $role) {
        global $wpdb;
        if ($role !== $old['role']) {
            if ($old['role'] === 'psc_admin' && psc_count_active_admins($id) === 0) throw new PSC_Error('Keep at least one active Admin.', 'role');
            if ($old['role'] === 'psc_sales_manager' && psc_manager_has_people($id)) {
                throw new PSC_Error('Move this manager’s Telecallers and teams to another manager first.', 'role');
            }
            if ($old['role'] === 'psc_telecaller') psc_end_manager_link($id, $admin['id']);
            $u = new WP_User($id);
            foreach (array_keys(PSC_ROLES) as $r) $u->remove_role($r);
            $u->add_role($role);
        }
        if ($mobile !== $old['mobile']) {
            // user_login cannot be changed through wp_update_user
            psc_check_db($wpdb->update($wpdb->users, ['user_login' => $mobile, 'user_nicename' => $mobile], ['ID' => $id]));
            clean_user_cache($id);
        }
        $r = wp_update_user(['ID' => $id, 'display_name' => $name, 'nickname' => $name, 'first_name' => $name]);
        if (is_wp_error($r)) throw new PSC_Error($r->get_error_message());
        psc_audit('employee.updated', 'employee', $id, [
            'before' => ['full_name' => $old['full_name'], 'mobile' => $old['mobile'], 'role' => $old['role']],
            'after'  => ['full_name' => $name, 'mobile' => $mobile, 'role' => $role],
        ]);
    });
}

function psc_manager_has_people($manager_id) {
    global $wpdb;
    return (bool) $wpdb->get_var($wpdb->prepare(
        "SELECT (SELECT COUNT(*) FROM " . psc_t('manager_links') . " WHERE manager_id = %d AND ended_at IS NULL)
              + (SELECT COUNT(*) FROM " . psc_t('teams') . " WHERE manager_id = %d AND is_active = 1)",
        $manager_id, $manager_id
    ));
}

function psc_set_active($id, $active) {
    $admin = psc_require_admin();
    $p = psc_profile($id);
    if (!$p) throw new PSC_Error('Employee not found.');
    if ($p['is_active'] === $active) return;
    if (!$active) {
        if ($id === $admin['id']) throw new PSC_Error('You cannot deactivate your own account.');
        if ($p['role'] === 'psc_admin' && psc_count_active_admins($id) === 0) throw new PSC_Error('Keep at least one active Admin.');
        if ($p['role'] === 'psc_sales_manager' && psc_manager_has_people($id)) {
            throw new PSC_Error('This manager still leads Telecallers or a team. Move them to another manager first.');
        }
    }
    psc_tx(function () use ($id, $active) {
        update_user_meta($id, 'psc_active', $active ? '1' : '0');
        psc_audit($active ? 'employee.activated' : 'employee.deactivated', 'employee', $id);
    });
    if (!$active) WP_Session_Tokens::get_instance($id)->destroy_all(); // signed out everywhere at once
}

function psc_admin_reset_password($id, $password, $confirm) {
    psc_require_admin();
    if (!psc_profile($id)) throw new PSC_Error('Employee not found.');
    psc_validate_password($password);
    if ($password !== $confirm) throw new PSC_Error('The two passwords do not match.', 'confirm_password');
    wp_set_password($password, $id); // signs the person out everywhere
    delete_user_meta($id, 'psc_failed_logins');
    delete_user_meta($id, 'psc_locked_until');
    psc_audit('employee.password_reset', 'employee', $id);
    if ($id === get_current_user_id()) {
        wp_set_current_user($id);
        wp_set_auth_cookie($id, true, is_ssl());
    }
}

/** Sets or clears a Telecaller's reporting manager. */
function psc_set_reporting_manager($telecaller_id, $manager_id) {
    $admin = psc_require_admin();
    $t = psc_profile($telecaller_id);
    if (!$t || $t['role'] !== 'psc_telecaller') throw new PSC_Error('Only Telecallers have a reporting manager.');
    if ($manager_id) psc_assert_manager($manager_id, 'manager_id');
    psc_tx(function () use ($telecaller_id, $manager_id, $admin) {
        global $wpdb;
        $current = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT manager_id FROM " . psc_t('manager_links') . " WHERE current_telecaller_id = %d FOR UPDATE", $telecaller_id
        ));
        if ($current === (int) $manager_id) return;
        psc_end_manager_link($telecaller_id, $admin['id']);
        if ($manager_id) psc_link_manager($telecaller_id, $manager_id, $admin['id']);
        psc_audit('employee.manager_changed', 'employee', $telecaller_id, ['from' => $current ?: null, 'to' => $manager_id ?: null]);
    });
}

function psc_end_manager_link($telecaller_id, $by) {
    global $wpdb;
    psc_check_db($wpdb->query($wpdb->prepare(
        "UPDATE " . psc_t('manager_links') . " SET ended_at = %s, ended_by = %d, current_telecaller_id = NULL WHERE current_telecaller_id = %d",
        psc_now(), $by, $telecaller_id
    )));
}

function psc_link_manager($telecaller_id, $manager_id, $by) {
    global $wpdb;
    psc_check_db($wpdb->insert(psc_t('manager_links'), [
        'manager_id' => $manager_id, 'telecaller_id' => $telecaller_id, 'current_telecaller_id' => $telecaller_id,
        'started_at' => psc_now(), 'started_by' => $by,
    ]));
}

/** One visible person with team and manager, or null. */
function psc_get_person($id) {
    foreach (psc_list_people(psc_me()) as $p) if ($p['id'] === (int) $id) return $p;
    return null;
}

function psc_person_history($id) {
    global $wpdb;
    $teams = $wpdb->get_results($wpdb->prepare(
        "SELECT m.*, t.name AS team_name FROM " . psc_t('team_members') . " m JOIN " . psc_t('teams') . " t ON t.id = m.team_id
          WHERE m.user_id = %d ORDER BY m.started_at DESC, m.id DESC", $id
    ), ARRAY_A);
    $managers = $wpdb->get_results($wpdb->prepare(
        "SELECT l.*, u.display_name AS manager_name FROM " . psc_t('manager_links') . " l LEFT JOIN {$wpdb->users} u ON u.ID = l.manager_id
          WHERE l.telecaller_id = %d ORDER BY l.started_at DESC, l.id DESC", $id
    ), ARRAY_A);
    return ['teams' => $teams, 'managers' => $managers];
}

function psc_count_people() {
    $out = ['total' => 0, 'active' => 0, 'psc_admin' => 0, 'psc_sales_manager' => 0, 'psc_telecaller' => 0];
    foreach (psc_list_people(psc_me()) as $p) {
        $out['total']++;
        if ($p['is_active']) {
            $out['active']++;
            $out[$p['role']]++;
        }
    }
    return $out;
}
