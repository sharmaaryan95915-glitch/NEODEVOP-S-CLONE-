<?php
defined('ABSPATH') || exit;

/* Small pieces of markup shared by the CRM templates. Everything printed is escaped. */

function psc_nav_items($role) {
    // [address, label, icon, in the phone's bottom bar, arrives in Phase 2]
    $items = [
        'psc_admin' => [
            ['', 'Dashboard', 'grid', true],
            ['customers', 'Customers', 'contact', true],
            ['employees', 'Employees', 'users', true],
            ['teams', 'Teams', 'team', true],
            ['manager-assignment', 'Manager assignment', 'branch', false],
            ['hierarchy', 'Reporting hierarchy', 'network', false],
            ['activity', 'Activity log', 'history', false],
            ['meeting-sessions', 'Meeting sessions', 'calendar', false, true],
            ['ldp-models', 'LDP models', 'layers', false, true],
            ['system-settings', 'System settings', 'settings', false, true],
        ],
        'psc_sales_manager' => [
            ['', 'Dashboard', 'grid', true],
            ['customers', 'Customers', 'contact', true],
            ['team', 'My team', 'team', true],
            ['account', 'My profile', 'user', true],
        ],
        'psc_telecaller' => [
            ['', 'Dashboard', 'grid', true],
            ['customers', 'Customers', 'contact', true],
            ['account', 'My profile', 'user', true],
        ],
    ];
    return $items[$role] ?? [];
}

/** The Phase 2 modules: shown in the Admin menu, with no data yet. */
const PSC_PLANNED = [
    'meeting-sessions' => ['Meeting sessions', 'calendar', 'Configure the meeting slots Telecallers can book with prospective LDP partners.'],
    'ldp-models'       => ['LDP models', 'layers', 'Define the LDP partnership models and their terms offered to partners.'],
    'system-settings'  => ['System settings', 'settings', 'Organisation-wide preferences for the CRM.'],
];

/** Simple line icons (inline SVG, no external files). */
function psc_icon($name, $class = 'icon') {
    $paths = [
        'home'    => '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
        'contact' => '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="10" cy="11" r="2.5"/><path d="M6.5 16.5c.8-1.6 2-2.4 3.5-2.4s2.7.8 3.5 2.4M16 9h3M16 13h3"/>',
        'users'   => '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
        'team'    => '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M6.5 20c.5-3.4 2.6-5.3 5.5-5.3s5 1.9 5.5 5.3M1.5 19c.3-2.2 1.5-3.6 3.4-3.9M22.5 19c-.3-2.2-1.5-3.6-3.4-3.9"/>',
        'history' => '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
        'user'    => '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 3.9-6.5 8-6.5s7.2 2.5 8 6.5"/>',
        'phone'   => '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
        'plus'    => '<path d="M12 5v14M5 12h14"/>',
        'pin'     => '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
        'search'  => '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
        'logout'  => '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
        'back'    => '<path d="m15 18-6-6 6-6"/>',
        'menu'    => '<path d="M4 7h16M4 12h16M4 17h16"/>',
        'grid'    => '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
        'branch'  => '<circle cx="6" cy="5" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="6" cy="19" r="2.2"/><path d="M6 7.2v9.6M18 9.2c0 5-6 4-11 8"/>',
        'network' => '<rect x="9" y="2.5" width="6" height="5" rx="1"/><rect x="2.5" y="16.5" width="6" height="5" rx="1"/><rect x="15.5" y="16.5" width="6" height="5" rx="1"/><path d="M12 7.5V12M5.5 16.5V12h13v4.5"/>',
        'calendar'=> '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M15 14.5l-3 2v-4"/>',
        'layers'  => '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
        'settings'=> '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
        'key'     => '<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 9-9M16 7l3 3M14 9l2 2"/>',
        'eye'     => '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'eye-off' => '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
        'close'   => '<path d="M6 6l12 12M18 6 6 18"/>',
        'star'    => '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    ];
    return '<svg class="' . esc_attr($class) . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ($paths[$name] ?? '') . '</svg>';
}

function psc_badge($text, $tone = 'grey') {
    return '<span class="badge badge-' . esc_attr($tone) . '">' . psc_h($text) . '</span>';
}

function psc_stage_badge($key) {
    return psc_badge(psc_stage_label($key), psc_stage_tone($key));
}

function psc_role_badge($role) {
    $tone = ['psc_admin' => 'ink', 'psc_sales_manager' => 'blue', 'psc_telecaller' => 'cyan'][$role] ?? 'grey';
    return psc_badge(psc_role_label($role), $tone);
}

function psc_active_badge($active) {
    return $active ? psc_badge('Active', 'green') : psc_badge('Inactive', 'red');
}

function psc_stars($n) {
    $n = (int) $n;
    if (!$n) return '<span class="muted small">No rating</span>';
    $out = '<span class="stars" aria-label="' . $n . ' of 5 stars">';
    for ($i = 1; $i <= 5; $i++) $out .= psc_icon('star', $i <= $n ? 'star on' : 'star');
    return $out . '</span>';
}

function psc_follow_up($date) {
    if (!$date) return '';
    $today = new DateTime(psc_today());
    $d = new DateTime($date);
    $days = (int) $today->diff($d)->format('%r%a');
    if ($days < 0) return '<span class="due overdue">Overdue · ' . psc_h($d->format('j M')) . '</span>';
    if ($days === 0) return '<span class="due today">Follow up today</span>';
    if ($days === 1) return '<span class="due">Follow up tomorrow</span>';
    return '<span class="due muted">Follow up ' . psc_h($d->format('j M')) . '</span>';
}

/** A labelled form field. $control is the already-built input HTML. */
function psc_field($label, $name, $control, $errors = [], $hint = '', $required = false) {
    $err = $errors[$name] ?? '';
    echo '<div class="field' . ($err ? ' has-error' : '') . '"><label for="' . esc_attr($name) . '">' . psc_h($label) . ($required ? ' <span class="req" aria-hidden="true">*</span>' : '') . '</label>';
    echo $control; // built with esc_attr/psc_h by the caller helpers below
    if ($err) echo '<p class="error" id="' . esc_attr($name) . '-error">' . psc_h($err) . '</p>';
    elseif ($hint) echo '<p class="hint">' . psc_h($hint) . '</p>';
    echo '</div>';
}

function psc_input($name, $value = '', $attrs = []) {
    $a = array_merge(['type' => 'text', 'id' => $name, 'name' => $name, 'value' => $value], $attrs);
    $html = '<input';
    foreach ($a as $k => $v) {
        if ($v === true) $html .= ' ' . esc_attr($k);
        elseif ($v !== false && $v !== null) $html .= ' ' . esc_attr($k) . '="' . esc_attr($v) . '"';
    }
    return $html . '>';
}

function psc_textarea($name, $value = '', $attrs = []) {
    $html = '<textarea id="' . esc_attr($name) . '" name="' . esc_attr($name) . '"';
    foreach ($attrs as $k => $v) $html .= ' ' . esc_attr($k) . '="' . esc_attr($v) . '"';
    return $html . '>' . esc_textarea($value) . '</textarea>';
}

/** $options: [value => label]. */
function psc_select($name, $options, $selected = '', $attrs = []) {
    $html = '<select id="' . esc_attr($name) . '" name="' . esc_attr($name) . '"';
    foreach ($attrs as $k => $v) $html .= ' ' . esc_attr($k) . '="' . esc_attr($v) . '"';
    $html .= '>';
    foreach ($options as $v => $l) {
        $html .= '<option value="' . esc_attr($v) . '"' . selected((string) $v, (string) $selected, false) . '>' . psc_h($l) . '</option>';
    }
    return $html . '</select>';
}

/** Error or success message at the top of a form. */
function psc_form_message($errors = [], $message = '') {
    if (!empty($errors['_form'])) echo '<p class="alert alert-error" role="alert">' . psc_h($errors['_form']) . '</p>';
    elseif ($errors) echo '<p class="alert alert-error" role="alert">Check the highlighted fields.</p>';
    elseif ($message) echo '<p class="alert alert-ok" role="status">' . psc_h($message) . '</p>';
}

function psc_page_header($title, $description = '', $actions = '', $back = null) {
    echo '<header class="page-header">';
    if ($back) echo '<a class="back" href="' . esc_url(psc_url($back[0])) . '">' . psc_icon('back') . psc_h($back[1]) . '</a>';
    echo '<div class="page-header-row"><div><h1>' . psc_h($title) . '</h1>';
    if ($description) echo '<div class="page-desc">' . $description . '</div>';
    echo '</div>';
    if ($actions) echo '<div class="page-actions">' . $actions . '</div>';
    echo '</div></header>';
}

function psc_button_link($path, $label, $variant = 'primary', $icon = '') {
    return '<a class="btn btn-' . esc_attr($variant) . '" href="' . esc_url(psc_url($path)) . '">' . ($icon ? psc_icon($icon) : '') . psc_h($label) . '</a>';
}

/** Stage, stars, follow-up date and note: used by "Add customer" and "Log an update". */
function psc_stage_fields_html($errors, $current = '', $rating = null, $note_label = 'Note') {
    $stages = psc_stages();
    $options = [];
    foreach ($stages as $k => $st) if (!empty($st['active']) || $k === $current) $options[$k] = $st['label'];
    if ($current === '') {
        foreach ($stages as $k => $st) if (!empty($st['active']) && empty($st['closed'])) { $current = $k; break; }
    }
    $sel = psc_old('status', $current);
    $meta = [];
    foreach ($stages as $k => $st) $meta[$k] = ['hint' => $st['hint'] ?? '', 'needs_date' => !empty($st['needs_date']), 'closed' => !empty($st['closed']), 'label' => $st['label']];
    echo '<div class="stage-fields" data-stages="' . esc_attr(wp_json_encode($meta)) . '">';
    psc_field('Status', 'status', psc_select('status', $options, $sel, ['data-stage-select' => '1']), $errors, $stages[$sel]['hint'] ?? '', true);

    $r = (int) psc_old('rating', $rating ?: '');
    $stars = '<div class="star-input" role="radiogroup" aria-label="Rating">';
    $stars .= '<input type="radio" name="rating" id="rating-0" value=""' . checked($r, 0, false) . '><label for="rating-0" class="star-clear">None</label>';
    for ($i = 1; $i <= 5; $i++) {
        $stars .= '<input type="radio" name="rating" id="rating-' . $i . '" value="' . $i . '"' . checked($r, $i, false) . '>';
        $stars .= '<label for="rating-' . $i . '" title="' . $i . ' star' . ($i > 1 ? 's' : '') . '">' . psc_icon('star', 'star') . '<span class="sr-only">' . $i . ' stars</span></label>';
    }
    $stars .= '</div>';
    psc_field('Rating', 'rating', $stars, $errors, 'How likely is this deal? 5 stars is the hottest.');

    echo '<div data-follow-up>';
    psc_field('Next follow-up', 'next_follow_up', psc_input('next_follow_up', psc_old('next_follow_up'), ['type' => 'date', 'min' => psc_today()]), $errors, 'Optional. It shows on the dashboard on that day.');
    echo '</div>';
    psc_field($note_label, 'note', psc_textarea('note', psc_old('note'), ['maxlength' => 1000, 'rows' => 3]), $errors, 'What was discussed, objections, what to say next time.');
    echo '</div>';
}
