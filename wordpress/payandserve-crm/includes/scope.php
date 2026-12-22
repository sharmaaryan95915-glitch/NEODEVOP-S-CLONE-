<?php
defined('ABSPATH') || exit;

/*
 * Who sees whom (the same rule for people and their customers):
 *   Admin          everyone
 *   Sales Manager  themselves, the Telecallers who report to them, and the members of teams they lead
 *   Telecaller     themselves
 * Every screen and every change goes through these functions on the server.
 */

/** People the given person may see: 'all' or a list of user ids. */
function psc_visible_ids($me) {
    global $wpdb;
    if (!$me || !$me['is_active']) return [];
    if ($me['role'] === 'psc_admin') return 'all';
    if ($me['role'] === 'psc_telecaller') return [$me['id']];
    $ids = $wpdb->get_col($wpdb->prepare(
        "SELECT telecaller_id FROM " . psc_t('manager_links') . " WHERE manager_id = %d AND ended_at IS NULL
         UNION
         SELECT m.user_id FROM " . psc_t('team_members') . " m JOIN " . psc_t('teams') . " t ON t.id = m.team_id
          WHERE t.manager_id = %d AND m.ended_at IS NULL",
        $me['id'], $me['id']
    ));
    $ids = array_map('intval', $ids);
    $ids[] = $me['id'];
    return array_values(array_unique($ids));
}

function psc_can_see($me, $user_id) {
    $v = psc_visible_ids($me);
    return $v === 'all' || in_array((int) $user_id, $v, true);
}

/** SQL condition limiting a column to visible ids (safe: ids are integers). */
function psc_ids_sql($column, $visible) {
    if ($visible === 'all') return '1=1';
    if (!$visible) return '1=0';
    return $column . ' IN (' . implode(',', array_map('intval', $visible)) . ')';
}

/** Every CRM person, with their current team and manager. Filtered to what $me may see. */
function psc_list_people($me, $filters = []) {
    global $wpdb;
    $visible = psc_visible_ids($me);
    if (!$visible) return [];
    $q = new WP_User_Query([
        'role__in' => array_keys(PSC_ROLES),
        'include'  => $visible === 'all' ? [] : $visible,
        'orderby'  => 'display_name',
        'order'    => 'ASC',
        'number'   => 2000,
    ]);
    $people = [];
    foreach ($q->get_results() as $u) {
        $p = psc_profile($u->ID);
        if ($p) $people[$p['id']] = $p + ['team_id' => null, 'team_name' => null, 'manager_id' => null, 'manager_name' => null];
    }
    if (!$people) return [];
    $in = implode(',', array_keys($people));
    foreach ($wpdb->get_results("SELECT m.user_id, t.id, t.name FROM " . psc_t('team_members') . " m JOIN " . psc_t('teams') . " t ON t.id = m.team_id WHERE m.ended_at IS NULL AND m.user_id IN ($in)", ARRAY_A) as $r) {
        $people[$r['user_id']]['team_id'] = (int) $r['id'];
        $people[$r['user_id']]['team_name'] = $r['name'];
    }
    foreach ($wpdb->get_results("SELECT l.telecaller_id, l.manager_id, u.display_name FROM " . psc_t('manager_links') . " l JOIN {$wpdb->users} u ON u.ID = l.manager_id WHERE l.ended_at IS NULL AND l.telecaller_id IN ($in)", ARRAY_A) as $r) {
        $people[$r['telecaller_id']]['manager_id'] = (int) $r['manager_id'];
        $people[$r['telecaller_id']]['manager_name'] = $r['display_name'];
    }
    $people = array_values($people);
    if (!empty($filters['role'])) $people = array_values(array_filter($people, fn($p) => $p['role'] === $filters['role']));
    if (isset($filters['active'])) $people = array_values(array_filter($people, fn($p) => $p['is_active'] === (bool) $filters['active']));
    if (!empty($filters['q'])) {
        $needle = mb_strtolower($filters['q']);
        $digits = preg_replace('/\D/', '', $filters['q']);
        $people = array_values(array_filter($people, fn($p) => mb_strpos(mb_strtolower($p['full_name']), $needle) !== false || ($digits !== '' && strpos($p['mobile'], $digits) !== false)));
    }
    return $people;
}

/** Active people of one role, as [id => name], for pickers. */
function psc_people_options($role) {
    $out = [];
    foreach (psc_list_people(psc_me(), ['role' => $role, 'active' => true]) as $p) $out[$p['id']] = $p['full_name'];
    return $out;
}
