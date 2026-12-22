<?php
defined('ABSPATH') || exit;

/*
 * Everything an Admin can customise from wp-admin (Pay&Serve CRM > Customize):
 * names, logo, sign-in picture, colours, texts, customer stages and districts.
 */

const PSC_TEXTS = [
    'login_headline'   => ['Sign-in page: big headline', 'Every partner, every call, one connected team.'],
    'login_subtext'    => ['Sign-in page: text under the headline', 'The LDP workspace for Pay&Serve Admins, Sales Managers and Telecallers.'],
    'login_welcome'    => ['Sign-in page: welcome title on phones', 'Welcome back'],
    'login_hint'       => ['Sign-in page: hint above the form', 'Use the mobile number registered by your Admin.'],
    'login_footer'     => ['Sign-in page: small print', 'Access is by invitation from your Admin.'],
    'forgot_text'      => ['Forgot password: what staff should do', 'Ask your Admin to set a new password for you. For your security, passwords are never sent by SMS or email.'],
    'admin_title'      => ['Admin dashboard title', 'Organisation overview'],
    'manager_title'    => ['Sales Manager dashboard title', 'Your team at a glance'],
    'telecaller_title' => ['Telecaller dashboard title', 'Your workspace'],
];

const PSC_COLORS = [
    'color_primary' => ['Main colour (buttons, links)', '#2e6ff5'],
    'color_accent'  => ['Accent colour', '#2cc8ee'],
    'color_dark'    => ['Dark colour (headings, side menu)', '#0a1f44'],
];

const PSC_TONES = ['grey' => 'Grey', 'blue' => 'Blue', 'cyan' => 'Cyan', 'green' => 'Green', 'amber' => 'Amber', 'red' => 'Red'];

function psc_default_stages() {
    return [
        ['key' => 'new',             'label' => 'New',             'hint' => 'Not contacted yet',                'tone' => 'grey',  'needs_date' => 0, 'closed' => 0, 'active' => 1],
        ['key' => 'in_conversation', 'label' => 'In conversation', 'hint' => 'Talking, interest not clear yet', 'tone' => 'blue',  'needs_date' => 0, 'closed' => 0, 'active' => 1],
        ['key' => 'follow_up',       'label' => 'Follow-up',       'hint' => 'Call again on the follow-up date', 'tone' => 'cyan',  'needs_date' => 1, 'closed' => 0, 'active' => 1],
        ['key' => 'hot_deal',        'label' => 'Hot deal',        'hint' => 'Very likely to sign',              'tone' => 'amber', 'needs_date' => 0, 'closed' => 0, 'active' => 1],
        ['key' => 'converted',       'label' => 'Converted',       'hint' => 'Became an LDP partner',            'tone' => 'green', 'needs_date' => 0, 'closed' => 1, 'active' => 1],
        ['key' => 'not_interested',  'label' => 'Not interested',  'hint' => 'Closed, not interested',           'tone' => 'red',   'needs_date' => 0, 'closed' => 1, 'active' => 1],
    ];
}

function psc_settings() {
    static $s = null;
    if ($s !== null) return $s;
    $saved = get_option('psc_settings', []);
    if (!is_array($saved)) $saved = [];
    $s = [
        'company_name'   => 'Pay&Serve',
        'product_name'   => 'LDP CRM',
        'logo_id'        => 0,
        'login_image_id' => 0,
        'texts'          => [],
        'colors'         => [],
        'stages'         => psc_default_stages(),
        'districts'      => [],
    ];
    foreach ($s as $k => $v) if (array_key_exists($k, $saved)) $s[$k] = $saved[$k];
    foreach (PSC_TEXTS as $k => [, $def]) if (!isset($s['texts'][$k]) || $s['texts'][$k] === '') $s['texts'][$k] = $def;
    foreach (PSC_COLORS as $k => [, $def]) if (empty($s['colors'][$k]) || !preg_match('/^#[0-9a-f]{6}$/i', $s['colors'][$k])) $s['colors'][$k] = $def;
    return $s;
}

function psc_text($key) {
    return psc_settings()['texts'][$key] ?? '';
}

function psc_logo_url() {
    $id = (int) psc_settings()['logo_id'];
    if ($id && ($u = wp_get_attachment_image_url($id, 'medium'))) return $u;
    if (($site_logo = get_theme_mod('custom_logo')) && ($u = wp_get_attachment_image_url($site_logo, 'medium'))) return $u;
    return PSC_URL . 'assets/logo.png';
}

function psc_login_image_url() {
    $id = (int) psc_settings()['login_image_id'];
    return $id ? wp_get_attachment_image_url($id, 'large') : '';
}

/** All stages in order, keyed by stage key. */
function psc_stages() {
    $out = [];
    foreach (psc_settings()['stages'] as $st) $out[$st['key']] = $st;
    return $out;
}

function psc_stage_label($key) {
    $st = psc_stages()[$key] ?? null;
    return $st ? $st['label'] : ucfirst(str_replace('_', ' ', $key));
}

function psc_stage_tone($key) {
    return psc_stages()[$key]['tone'] ?? 'grey';
}

function psc_districts() {
    return psc_settings()['districts'];
}

/** CSS variables for the chosen colours (only validated hex values reach here). */
function psc_brand_css() {
    $c = psc_settings()['colors'];
    return sprintf(
        ':root{--pay:%1$s;--pay-dark:color-mix(in srgb,%1$s 82%%,#000);--pay-50:color-mix(in srgb,%1$s 8%%,#fff);--pay-100:color-mix(in srgb,%1$s 16%%,#fff);--serve:%2$s;--serve-50:color-mix(in srgb,%2$s 10%%,#fff);--ink:%3$s;--ink-soft:color-mix(in srgb,%3$s 85%%,#fff)}',
        $c['color_primary'], $c['color_accent'], $c['color_dark']
    );
}
