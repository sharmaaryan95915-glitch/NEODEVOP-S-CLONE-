<?php
defined('ABSPATH') || exit;

/** Teams the signed-in person may see: Admin all, manager the teams they lead, Telecaller their own. */
function psc_list_teams() {
    global $wpdb;
    $me = psc_me();
    if (!$me) return [];
    $tt = psc_t('teams');
    $tm = psc_t('team_members');
    $where = '1=1';
    if ($me['role'] === 'psc_sales_manager') $where = $wpdb->prepare('t.manager_id = %d', $me['id']);
    if ($me['role'] === 'psc_telecaller') $where = $wpdb->prepare("t.id IN (SELECT team_id FROM $tm WHERE user_id = %d AND ended_at IS NULL)", $me['id']);
    return $wpdb->get_results(
        "SELECT t.*, u.display_name AS manager_name,
                (SELECT COUNT(*) FROM $tm m WHERE m.team_id = t.id AND m.ended_at IS NULL) AS member_count
           FROM $tt t LEFT JOIN {$wpdb->users} u ON u.ID = t.manager_id
          WHERE $where ORDER BY t.is_active DESC, t.name ASC",
        ARRAY_A
    );
}

function psc_get_team($id) {
    foreach (psc_list_teams() as $t) if ((int) $t['id'] === (int) $id) return $t;
    return null;
}

function psc_team_members($team_id, $current_only = true) {
    global $wpdb;
    $extra = $current_only ? 'AND m.ended_at IS NULL' : '';
    return $wpdb->get_results($wpdb->prepare(
        "SELECT m.*, u.display_name AS full_name, u.user_login AS mobile, s.display_name AS started_by_name, e.display_name AS ended_by_name
           FROM " . psc_t('team_members') . " m
           JOIN {$wpdb->users} u ON u.ID = m.user_id
           LEFT JOIN {$wpdb->users} s ON s.ID = m.started_by
           LEFT JOIN {$wpdb->users} e ON e.ID = m.ended_by
          WHERE m.team_id = %d $extra ORDER BY m.ended_at IS NULL DESC, m.started_at DESC, m.id DESC",
        $team_id
    ), ARRAY_A);
}

function psc_validate_team($data, $except = 0) {
    global $wpdb;
    $name = psc_clean_name($data['name'] ?? '');
    if (mb_strlen($name) < 2) throw new PSC_Error('Enter a team name.', 'name');
    if (mb_strlen($name) > 80) throw new PSC_Error('Keep the name under 80 characters.', 'name');
    $dup = $wpdb->get_var($wpdb->prepare("SELECT id FROM " . psc_t('teams') . " WHERE name = %s AND id <> %d", $name, $except));
    if ($dup) throw new PSC_Error('A team with this name already exists.', 'name');
    $desc = psc_text_or_null($data['description'] ?? '', 500, 'Description', 'description');
    return [$name, $desc];
}

function psc_create_team($data) {
    psc_require_admin();
    [$name, $desc] = psc_validate_team($data);
    $manager_id = (int) ($data['manager_id'] ?? 0);
    if ($manager_id) psc_assert_manager($manager_id, 'manager_id');
    return psc_tx(function () use ($name, $desc, $manager_id) {
        global $wpdb;
        psc_check_db($wpdb->insert(psc_t('teams'), [
            'name' => $name, 'description' => $desc, 'manager_id' => $manager_id ?: null,
            'is_active' => 1, 'created_at' => psc_now(), 'updated_at' => psc_now(),
        ]));
        $id = (int) $wpdb->insert_id;
        psc_audit('team.created', 'team', $id, ['name' => $name, 'manager_id' => $manager_id ?: null]);
        return $id;
    });
}

function psc_update_team($id, $data) {
    psc_require_admin();
    $old = psc_get_team($id);
    if (!$old) throw new PSC_Error('Team not found.');
    [$name, $desc] = psc_validate_team($data, $id);
    $active = !empty($data['is_active']) ? 1 : 0;
    if (!$active && (int) $old['member_count'] > 0) throw new PSC_Error('Remove or transfer the members before closing this team.', 'is_active');
    psc_tx(function () use ($id, $name, $desc, $active, $old) {
        global $wpdb;
        psc_check_db($wpdb->update(psc_t('teams'), ['name' => $name, 'description' => $desc, 'is_active' => $active, 'updated_at' => psc_now()], ['id' => $id]));
        psc_audit('team.updated', 'team', $id, [
            'before' => ['name' => $old['name'], 'description' => $old['description'], 'is_active' => (int) $old['is_active']],
            'after'  => ['name' => $name, 'description' => $desc, 'is_active' => $active],
        ]);
    });
}

function psc_set_team_manager($id, $manager_id) {
    psc_require_admin();
    $team = psc_get_team($id);
    if (!$team) throw new PSC_Error('Team not found.');
    if ($manager_id) psc_assert_manager($manager_id, 'manager_id');
    if ((int) $team['manager_id'] === (int) $manager_id) return;
    psc_tx(function () use ($id, $manager_id, $team) {
        global $wpdb;
        psc_check_db($wpdb->update(psc_t('teams'), ['manager_id' => $manager_id ?: null, 'updated_at' => psc_now()], ['id' => $id]));
        psc_audit('team.manager_changed', 'team', $id, ['from' => $team['manager_id'] ? (int) $team['manager_id'] : null, 'to' => $manager_id ?: null]);
    });
}

/** Puts a person in a team; if they are in another team this is recorded as a transfer. */
function psc_add_team_member($team_id, $user_id) {
    $admin = psc_require_admin();
    $team = psc_get_team($team_id);
    if (!$team || !$team['is_active']) throw new PSC_Error('Choose an open team.');
    $p = psc_profile($user_id);
    if (!$p || !$p['is_active'] || $p['role'] === 'psc_admin') throw new PSC_Error('Choose an active Telecaller or Sales Manager.', 'user_id');
    psc_tx(function () use ($team_id, $user_id, $admin) {
        psc_place_in_team($team_id, $user_id, $admin['id']);
    });
}

function psc_place_in_team($team_id, $user_id, $by) {
    global $wpdb;
    $tm = psc_t('team_members');
    $current = $wpdb->get_row($wpdb->prepare("SELECT * FROM $tm WHERE current_user_id = %d FOR UPDATE", $user_id), ARRAY_A);
    if ($current && (int) $current['team_id'] === (int) $team_id) throw new PSC_Error('This person is already in this team.', 'user_id');
    if ($current) {
        psc_check_db($wpdb->update($tm, ['ended_at' => psc_now(), 'ended_by' => $by, 'end_reason' => 'transferred', 'current_user_id' => null], ['id' => $current['id']]));
    }
    psc_check_db($wpdb->insert($tm, [
        'team_id' => $team_id, 'user_id' => $user_id, 'current_user_id' => $user_id, 'started_at' => psc_now(), 'started_by' => $by,
    ]));
    if ($current) psc_audit('team.member_transferred', 'team', $team_id, ['user_id' => $user_id, 'from_team_id' => (int) $current['team_id']]);
    else psc_audit('team.member_added', 'team', $team_id, ['user_id' => $user_id]);
}

function psc_remove_team_member($team_id, $user_id) {
    $admin = psc_require_admin();
    psc_tx(function () use ($team_id, $user_id, $admin) {
        global $wpdb;
        $n = psc_check_db($wpdb->query($wpdb->prepare(
            "UPDATE " . psc_t('team_members') . " SET ended_at = %s, ended_by = %d, end_reason = 'removed', current_user_id = NULL
              WHERE team_id = %d AND current_user_id = %d",
            psc_now(), $admin['id'], $team_id, $user_id
        )));
        if (!$n) throw new PSC_Error('This person is not in the team any more.');
        psc_audit('team.member_removed', 'team', $team_id, ['user_id' => $user_id]);
    });
}
