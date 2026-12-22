<?php
defined('ABSPATH') || exit;

/*
 * Activity log. The CRM only ever inserts into it: no screen or function edits or
 * deletes entries. (Shared MySQL hosting usually does not allow database triggers,
 * so this is enforced by the plugin; only someone with direct database access could change it.)
 */

function psc_audit($action, $entity_type, $entity_id = null, $details = [], $actor_id = null) {
    global $wpdb;
    $ip = isset($_SERVER['REMOTE_ADDR']) ? substr(sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])), 0, 45) : null;
    psc_check_db($wpdb->insert(psc_t('audit_log'), [
        'actor_id'    => $actor_id ?? (get_current_user_id() ?: null),
        'action'      => $action,
        'entity_type' => $entity_type,
        'entity_id'   => $entity_id,
        'details'     => wp_json_encode($details),
        'ip'          => $ip,
        'created_at'  => psc_now(),
    ]));
}

const PSC_ACTION_LABELS = [
    'auth.login'                => 'Signed in',
    'auth.login_failed'         => 'Failed sign-in',
    'auth.locked'               => 'Account locked after failed sign-ins',
    'employee.created'          => 'Added employee',
    'employee.updated'          => 'Edited employee',
    'employee.activated'        => 'Activated account',
    'employee.deactivated'      => 'Deactivated account',
    'employee.manager_changed'  => 'Changed reporting manager',
    'employee.password_reset'   => 'Reset password',
    'employee.password_changed' => 'Changed own password',
    'team.created'              => 'Created team',
    'team.updated'              => 'Edited team',
    'team.manager_changed'      => 'Changed team manager',
    'team.member_added'         => 'Added to team',
    'team.member_transferred'   => 'Transferred team',
    'team.member_removed'       => 'Removed from team',
    'customer.created'          => 'Added customer',
    'customer.updated'          => 'Edited customer',
    'customer.reassigned'       => 'Reassigned customer',
    'customer.update_logged'    => 'Logged a call',
    'settings.updated'          => 'Changed CRM settings',
];

function psc_action_label($a) {
    return PSC_ACTION_LABELS[$a] ?? $a;
}

/** Admin only: latest entries, optionally for one record. */
function psc_list_audit($limit = 50, $entity_type = null, $entity_id = null) {
    global $wpdb;
    $me = psc_me();
    if (!$me || $me['role'] !== 'psc_admin') return [];
    $where = '';
    $args = [];
    if ($entity_type && $entity_id) {
        $where = 'WHERE l.entity_type = %s AND l.entity_id = %d';
        $args = [$entity_type, $entity_id];
    }
    $args[] = min(500, max(1, (int) $limit));
    return $wpdb->get_results($wpdb->prepare(
        "SELECT l.*, u.display_name AS actor_name FROM " . psc_t('audit_log') . " l
           LEFT JOIN {$wpdb->users} u ON u.ID = l.actor_id $where
          ORDER BY l.id DESC LIMIT %d",
        $args
    ), ARRAY_A);
}
