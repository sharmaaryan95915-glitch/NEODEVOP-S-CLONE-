<?php
defined('ABSPATH') || exit;

/** An error whose message is safe to show; $field names the form input it belongs to. */
class PSC_Error extends Exception {
    public $field;
    public function __construct($message, $field = '') {
        parent::__construct($message);
        $this->field = $field;
    }
}

/** Table name with the site's prefix. */
function psc_t($name) {
    global $wpdb;
    return $wpdb->prefix . 'psc_' . $name;
}

/** Address of a CRM screen, e.g. psc_url('customers/12'). Works with or without pretty permalinks. */
function psc_url($path = '', $args = []) {
    $path = ltrim($path, '/');
    if (get_option('permalink_structure')) {
        $url = home_url('/crm/' . $path);
    } else {
        $url = add_query_arg('psc_route', $path === '' ? '/' : $path, home_url('/'));
    }
    return $args ? add_query_arg($args, $url) : $url;
}

function psc_redirect($path = '', $args = []) {
    wp_safe_redirect(psc_url($path, $args));
    exit;
}

/** Runs $fn inside a database transaction; any exception rolls everything back. */
function psc_tx(callable $fn) {
    global $wpdb;
    // Fail within seconds rather than leave the page loading if a row is locked.
    $wpdb->query('SET SESSION innodb_lock_wait_timeout = 10');
    $wpdb->query('START TRANSACTION');
    try {
        $result = $fn();
        $wpdb->query('COMMIT');
        return $result;
    } catch (Throwable $e) {
        $wpdb->query('ROLLBACK');
        throw $e;
    }
}

/** Throws when a query failed, so a half-done change is rolled back. */
function psc_check_db($result) {
    global $wpdb;
    if ($result === false) {
        error_log('[payandserve-crm] database error: ' . $wpdb->last_error);
        if (stripos($wpdb->last_error, 'Duplicate entry') !== false) {
            throw new PSC_Error('This was just changed by someone else. Refresh and try again.');
        }
        throw new PSC_Error('Something went wrong while saving. Try again.');
    }
    return $result;
}

/** Indian mobile number as 10 digits, or '' when it is not valid. */
function psc_normalize_mobile($raw) {
    $d = preg_replace('/\D+/', '', (string) $raw);
    if (strlen($d) === 12 && strpos($d, '91') === 0) $d = substr($d, 2);
    if (strlen($d) === 11 && $d[0] === '0') $d = substr($d, 1);
    return preg_match('/^[6-9]\d{9}$/', $d) ? $d : '';
}

function psc_format_mobile($m) {
    return strlen($m) === 10 ? substr($m, 0, 5) . ' ' . substr($m, 5) : $m;
}

function psc_clean_name($v) {
    return trim(preg_replace('/\s+/u', ' ', (string) $v));
}

/** Optional text: trimmed, or null when empty. */
function psc_text_or_null($v, $max, $label, $field) {
    $v = trim((string) $v);
    if ($v === '') return null;
    if (mb_strlen($v) > $max) throw new PSC_Error("$label is too long (at most $max characters).", $field);
    return $v;
}

function psc_now() {
    return current_time('mysql', true); // UTC
}

/** Today's date in India (YYYY-MM-DD); follow-ups are planned in Indian days. */
function psc_today() {
    $d = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
    return $d->format('Y-m-d');
}

/** A UTC database time shown in India time. */
function psc_datetime($utc) {
    if (!$utc) return '—';
    $d = new DateTime($utc, new DateTimeZone('UTC'));
    $d->setTimezone(new DateTimeZone('Asia/Kolkata'));
    return $d->format('j M Y, g:i a');
}

function psc_date($ymd) {
    if (!$ymd) return '—';
    $d = DateTime::createFromFormat('Y-m-d', substr($ymd, 0, 10), new DateTimeZone('Asia/Kolkata'));
    return $d ? $d->format('j M Y') : '—';
}

function psc_valid_date($v) {
    $d = DateTime::createFromFormat('Y-m-d', (string) $v);
    return $d && $d->format('Y-m-d') === $v;
}

function psc_initials($name) {
    $parts = preg_split('/\s+/', trim($name));
    $out = '';
    foreach (array_slice($parts, 0, 2) as $p) $out .= mb_strtoupper(mb_substr($p, 0, 1));
    return $out ?: '?';
}

/** Escaped HTML; shorthand used throughout the templates. */
function psc_h($v) {
    return esc_html((string) $v);
}

/** Field value from the last POST, so a form keeps what was typed after an error. */
function psc_old($key, $default = '') {
    if (isset($_POST[$key]) && is_string($_POST[$key])) return wp_unslash($_POST[$key]);
    return $default;
}

function psc_post($key) {
    return isset($_POST[$key]) && is_string($_POST[$key]) ? trim(wp_unslash($_POST[$key])) : '';
}

function psc_get($key) {
    return isset($_GET[$key]) && is_string($_GET[$key]) ? sanitize_text_field(wp_unslash($_GET[$key])) : '';
}
