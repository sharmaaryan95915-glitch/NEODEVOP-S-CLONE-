<?php
defined('ABSPATH') || exit;

/*
 * Customers. A customer is visible to whoever may see its owner:
 *   Telecaller     the customers they own (new customers are always theirs)
 *   Sales Manager  their own and their Telecallers' customers; may reassign among them
 *   Admin          every customer; may assign to any active Telecaller or Sales Manager
 */

function psc_customer_select() {
    global $wpdb;
    return "SELECT c.*, o.display_name AS owner_name, cb.display_name AS created_by_name,
                   (SELECT u.note FROM " . psc_t('customer_updates') . " u WHERE u.customer_id = c.id AND u.note IS NOT NULL AND u.note <> ''
                     ORDER BY u.id DESC LIMIT 1) AS last_note
              FROM " . psc_t('customers') . " c
              JOIN {$wpdb->users} o ON o.ID = c.owner_id
              JOIN {$wpdb->users} cb ON cb.ID = c.created_by";
}

function psc_list_customers($f = []) {
    global $wpdb;
    $me = psc_me();
    $where = [psc_ids_sql('c.owner_id', psc_visible_ids($me))];
    $today = psc_today();
    if (!empty($f['q'])) {
        $like = '%' . $wpdb->esc_like($f['q']) . '%';
        $digits = preg_replace('/\D/', '', $f['q']);
        $where[] = strlen($digits) >= 3
            ? $wpdb->prepare('(c.full_name LIKE %s OR c.district LIKE %s OR c.mobile LIKE %s)', $like, $like, '%' . $digits . '%')
            : $wpdb->prepare('(c.full_name LIKE %s OR c.district LIKE %s)', $like, $like);
    }
    if (!empty($f['status']) && isset(psc_stages()[$f['status']])) $where[] = $wpdb->prepare('c.status = %s', $f['status']);
    if (!empty($f['rating']) && preg_match('/^[1-5]$/', $f['rating'])) $where[] = $wpdb->prepare('c.rating >= %d', $f['rating']);
    if (!empty($f['owner']) && ctype_digit((string) $f['owner'])) $where[] = $wpdb->prepare('c.owner_id = %d', $f['owner']);
    if (($f['due'] ?? '') === 'today') $where[] = $wpdb->prepare('c.next_follow_up = %s', $today);
    if (($f['due'] ?? '') === 'overdue') $where[] = $wpdb->prepare('c.next_follow_up < %s', $today);
    $sql = psc_customer_select() . ' WHERE ' . implode(' AND ', $where) . $wpdb->prepare(
        ' ORDER BY (c.next_follow_up IS NOT NULL AND c.next_follow_up <= %s) DESC, c.next_follow_up IS NULL, c.next_follow_up, c.updated_at DESC LIMIT 500',
        $today
    );
    return $wpdb->get_results($sql, ARRAY_A);
}

/** One customer, or null when it does not exist or the signed-in person may not see it. */
function psc_get_customer($id) {
    global $wpdb;
    $c = $wpdb->get_row($wpdb->prepare(psc_customer_select() . ' WHERE c.id = %d', $id), ARRAY_A);
    if (!$c || !psc_can_see(psc_me(), $c['owner_id'])) return null;
    return $c;
}

function psc_customer_updates($id) {
    global $wpdb;
    if (!psc_get_customer($id)) return [];
    return $wpdb->get_results($wpdb->prepare(
        "SELECT u.*, p.display_name AS author_name FROM " . psc_t('customer_updates') . " u JOIN {$wpdb->users} p ON p.ID = u.author_id
          WHERE u.customer_id = %d ORDER BY u.id DESC LIMIT 200", $id
    ), ARRAY_A);
}

function psc_customer_stats() {
    global $wpdb;
    $vis = psc_ids_sql('c.owner_id', psc_visible_ids(psc_me()));
    $ct = psc_t('customers');
    $today = psc_today();
    $by_status = [];
    foreach ($wpdb->get_results("SELECT status, COUNT(*) n FROM $ct c WHERE $vis GROUP BY status", ARRAY_A) as $r) $by_status[$r['status']] = (int) $r['n'];
    $due = $wpdb->get_row($wpdb->prepare(
        "SELECT SUM(c.next_follow_up = %s) today, SUM(c.next_follow_up < %s) overdue FROM $ct c WHERE $vis", $today, $today
    ), ARRAY_A);
    $by_owner = $wpdb->get_results($wpdb->prepare(
        "SELECT c.owner_id, u.display_name owner_name, COUNT(*) total,
                SUM(c.status = 'hot_deal') hot_deal, SUM(c.status = 'converted') converted, SUM(c.next_follow_up <= %s) due
           FROM $ct c JOIN {$wpdb->users} u ON u.ID = c.owner_id WHERE $vis
          GROUP BY c.owner_id, u.display_name ORDER BY total DESC LIMIT 50", $today
    ), ARRAY_A);
    return [
        'total' => array_sum($by_status), 'by_status' => $by_status,
        'due_today' => (int) ($due['today'] ?? 0), 'overdue' => (int) ($due['overdue'] ?? 0), 'by_owner' => $by_owner,
    ];
}

/** People a customer can be assigned to by the signed-in person: [id => label]. Empty for Telecallers. */
function psc_assignable_owners() {
    $me = psc_me();
    if (!$me || $me['role'] === 'psc_telecaller') return [];
    $out = [];
    foreach (psc_list_people($me, ['active' => true]) as $p) {
        if ($p['role'] === 'psc_admin') continue;
        $out[$p['id']] = $p['role'] === 'psc_sales_manager' ? $p['full_name'] . ' (Sales Manager)' : $p['full_name'];
    }
    return $out;
}

// ---- Changes ----------------------------------------------------------------------------

/** The signed-in person, re-read from the database and required to be active. */
function psc_actor() {
    $me = psc_me();
    $fresh = $me ? psc_profile($me['id']) : null;
    if (!$fresh || !$fresh['is_active']) throw new PSC_Error('Your account is not active.');
    return $fresh;
}

function psc_resolve_owner($actor, $requested, $fallback) {
    $owner = $actor['role'] === 'psc_telecaller' ? $actor['id'] : ((int) $requested ?: (int) $fallback);
    if ($owner === $actor['id']) return $owner;
    $p = psc_profile($owner);
    if (!$p || !$p['is_active'] || $p['role'] === 'psc_admin') throw new PSC_Error('Assign the customer to an active Telecaller or Sales Manager.', 'owner_id');
    if (!psc_can_see($actor, $owner)) throw new PSC_Error('You can only assign customers to people you manage.', 'owner_id');
    return $owner;
}

function psc_customer_fields($data, $except = 0) {
    global $wpdb;
    $name = psc_clean_name($data['full_name'] ?? '');
    if (mb_strlen($name) < 2) throw new PSC_Error('Enter the customer’s name.', 'full_name');
    if (mb_strlen($name) > 120) throw new PSC_Error('Keep the name under 120 characters.', 'full_name');
    $mobile = psc_normalize_mobile($data['mobile'] ?? '');
    if (!$mobile) throw new PSC_Error('Enter a valid 10-digit mobile number.', 'mobile');
    $dup = $wpdb->get_var($wpdb->prepare(
        "SELECT u.display_name FROM " . psc_t('customers') . " c JOIN {$wpdb->users} u ON u.ID = c.owner_id WHERE c.mobile = %s AND c.id <> %d",
        $mobile, $except
    ));
    if ($dup !== null) throw new PSC_Error("This customer is already in the CRM (with $dup).", 'mobile');
    return [
        'full_name' => $name,
        'mobile'    => $mobile,
        'district'  => psc_text_or_null(psc_clean_name($data['district'] ?? ''), 80, 'District', 'district'),
        'address'   => psc_text_or_null($data['address'] ?? '', 500, 'Address', 'address'),
    ];
}

/** Checks stage, stars, date and note; returns the values to store. */
function psc_stage_fields($data, $keep_key = '') {
    $stages = psc_stages();
    $key = (string) ($data['status'] ?? '');
    $st = $stages[$key] ?? null;
    if (!$st || (empty($st['active']) && $key !== $keep_key)) throw new PSC_Error('Choose a status.', 'status');
    $rating = trim((string) ($data['rating'] ?? ''));
    if ($rating !== '' && !preg_match('/^[1-5]$/', $rating)) throw new PSC_Error('Choose 1 to 5 stars.', 'rating');
    $date = trim((string) ($data['next_follow_up'] ?? ''));
    if ($date !== '' && !psc_valid_date($date)) throw new PSC_Error('Pick a valid date.', 'next_follow_up');
    if (!empty($st['closed'])) $date = '';
    elseif (!empty($st['needs_date']) && $date === '') throw new PSC_Error("Pick the date to follow up (needed for “{$st['label']}”).", 'next_follow_up');
    return [
        'status' => $key,
        'rating' => $rating === '' ? null : (int) $rating,
        'next_follow_up' => $date === '' ? null : $date,
        'note' => psc_text_or_null($data['note'] ?? '', 1000, 'Note', 'note'),
    ];
}

function psc_create_customer($data) {
    $actor = psc_actor();
    $fields = psc_customer_fields($data);
    $stage = psc_stage_fields($data);
    $owner = psc_resolve_owner($actor, $data['owner_id'] ?? 0, $actor['id']);
    return psc_tx(function () use ($actor, $fields, $stage, $owner) {
        global $wpdb;
        $now = psc_now();
        psc_check_db($wpdb->insert(psc_t('customers'), $fields + [
            'status' => $stage['status'], 'rating' => $stage['rating'], 'next_follow_up' => $stage['next_follow_up'],
            'owner_id' => $owner, 'created_by' => $actor['id'], 'created_at' => $now, 'updated_at' => $now,
        ]));
        $id = (int) $wpdb->insert_id;
        psc_check_db($wpdb->insert(psc_t('customer_updates'), [
            'customer_id' => $id, 'author_id' => $actor['id'], 'status' => $stage['status'], 'rating' => $stage['rating'],
            'next_follow_up' => $stage['next_follow_up'], 'note' => $stage['note'] ?? 'Customer added.', 'created_at' => $now,
        ]));
        psc_audit('customer.created', 'customer', $id, ['full_name' => $fields['full_name'], 'owner_id' => $owner, 'status' => $stage['status']]);
        return $id;
    });
}

/** Locks a customer the actor may work on, or throws "not found". */
function psc_lock_customer($actor, $id) {
    global $wpdb;
    $c = $wpdb->get_row($wpdb->prepare("SELECT * FROM " . psc_t('customers') . " WHERE id = %d FOR UPDATE", $id), ARRAY_A);
    if (!$c || !psc_can_see($actor, $c['owner_id'])) throw new PSC_Error('Customer not found.');
    return $c;
}

function psc_update_customer($id, $data) {
    $actor = psc_actor();
    psc_tx(function () use ($actor, $id, $data) {
        global $wpdb;
        $old = psc_lock_customer($actor, $id);
        $fields = psc_customer_fields($data, $id);
        $owner = $actor['role'] === 'psc_telecaller' ? (int) $old['owner_id'] : psc_resolve_owner($actor, $data['owner_id'] ?? 0, $old['owner_id']);
        psc_check_db($wpdb->update(psc_t('customers'), $fields + ['owner_id' => $owner, 'updated_at' => psc_now()], ['id' => $id]));
        $before = array_intersect_key($old, $fields + ['owner_id' => 0]);
        psc_audit($owner !== (int) $old['owner_id'] ? 'customer.reassigned' : 'customer.updated', 'customer', $id, [
            'before' => $before, 'after' => $fields + ['owner_id' => $owner],
        ]);
    });
}

/** Logs a call or stage change and moves the customer to that stage. */
function psc_log_customer_update($id, $data) {
    $actor = psc_actor();
    psc_tx(function () use ($actor, $id, $data) {
        global $wpdb;
        $c = psc_lock_customer($actor, $id);
        $stage = psc_stage_fields($data, $c['status']);
        $now = psc_now();
        psc_check_db($wpdb->insert(psc_t('customer_updates'), [
            'customer_id' => $id, 'author_id' => $actor['id'], 'status' => $stage['status'], 'rating' => $stage['rating'],
            'next_follow_up' => $stage['next_follow_up'], 'note' => $stage['note'], 'created_at' => $now,
        ]));
        psc_check_db($wpdb->update(psc_t('customers'), [
            'status' => $stage['status'],
            'rating' => $stage['rating'] ?? ($c['rating'] === null ? null : (int) $c['rating']), // keep the stars unless new ones are given
            'next_follow_up' => $stage['next_follow_up'],
            'updated_at' => $now,
        ], ['id' => $id]));
        psc_audit('customer.update_logged', 'customer', $id, ['status' => $stage['status']]);
    });
}
