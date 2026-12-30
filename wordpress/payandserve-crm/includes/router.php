<?php
defined('ABSPATH') || exit;

/*
 * The CRM lives at /crm on the WordPress site and draws its own pages (not the theme).
 * Every page checks the signed-in person and their role on the server; every form
 * carries a WordPress nonce against cross-site requests.
 */

function psc_register_routes() {
    add_rewrite_rule('^crm/?$', 'index.php?psc_route=/', 'top');
    add_rewrite_rule('^crm/(.+?)/?$', 'index.php?psc_route=$matches[1]', 'top');
}
add_action('init', 'psc_register_routes');
add_filter('query_vars', function ($v) { $v[] = 'psc_route'; return $v; });

/** The CRM route of this request ('' for the dashboard), or null when it is not a CRM page. */
function psc_current_route() {
    $r = get_query_var('psc_route');
    if ($r === '' && isset($_GET['psc_route'])) $r = sanitize_text_field(wp_unslash($_GET['psc_route']));
    if ($r === '' || $r === null) {
        // Also recognise /crm/... from the address itself, so the CRM opens even when the
        // site's address rules were not refreshed (Settings > Permalinks not saved yet).
        $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
        $base = rtrim((string) parse_url(home_url('/'), PHP_URL_PATH), '/');
        if (preg_match('#^' . preg_quote($base, '#') . '/crm(?:/(.*))?$#', $path, $m)) {
            $r = isset($m[1]) && trim($m[1], '/') !== '' ? $m[1] : '/';
        }
    }
    if ($r === '' || $r === null) return null;
    return trim(preg_replace('#[^a-z0-9/_-]#i', '', $r), '/');
}

// If the /crm address rules are missing (a plugin or setting reset them), add them back once.
add_action('init', function () {
    if (!get_option('permalink_structure')) return;
    $rules = get_option('rewrite_rules');
    if (is_array($rules) && !isset($rules['^crm/?$'])) flush_rewrite_rules(false);
}, 99);

add_action('template_redirect', function () {
    $route = psc_current_route();
    if ($route === null) return;
    psc_dispatch($route);
    exit;
}, 1);

// CRM addresses have no trailing slash; stop WordPress from "correcting" them.
add_filter('redirect_canonical', function ($url) {
    return psc_current_route() === null ? $url : false;
});


function psc_dispatch($route) {
    status_header(200);
    nocache_headers();
    // Never let a page cache (LiteSpeed Cache, WP Super Cache, W3TC, host caches) store CRM pages:
    // each page is private to the signed-in person and its forms carry one-time tokens.
    if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE', true);
    if (!defined('DONOTCACHEOBJECT')) define('DONOTCACHEOBJECT', true);
    if (!defined('DONOTMINIFY')) define('DONOTMINIFY', true);
    header('X-LiteSpeed-Cache-Control: no-cache');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0, private');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    $parts = $route === '' ? [] : explode('/', $route);
    $first = $parts[0] ?? '';

    if ($first === 'login') return psc_page_login();
    if ($first === 'forgot-password') return psc_render('forgot', [], 'Forgot password', 'auth');

    $me = psc_me();
    if (!$me) psc_redirect('login', is_user_logged_in() ? ['reason' => 'inactive'] : []);

    if ($first === 'logout') {
        if ($_SERVER['REQUEST_METHOD'] === 'POST' && check_admin_referer('psc_logout')) {
            wp_logout();
            psc_redirect('login', ['signed_out' => 1]);
        }
        psc_redirect();
    }

    $id = isset($parts[1]) && ctype_digit($parts[1]) ? (int) $parts[1] : 0;
    $is_new = ($parts[1] ?? '') === 'new';
    $admin = $me['role'] === 'psc_admin';

    switch ($first) {
        case '':
            return psc_page_dashboard($me);
        case 'customers':
            if ($is_new) return psc_page_customer_new($me);
            if ($id) return psc_page_customer($me, $id);
            if (count($parts) === 1) return psc_render('customers', ['me' => $me], 'Customers');
            break;
        case 'employees':
            if (!$admin) break;
            if ($is_new) return psc_page_employee_new();
            if ($id) return psc_page_employee($me, $id);
            if (count($parts) === 1) return psc_render('employees', ['me' => $me], 'Employees');
            break;
        case 'teams':
            if (!$admin) break;
            if ($is_new) return psc_page_team_new();
            if ($id) return psc_page_team($id);
            if (count($parts) === 1) return psc_render('teams', [], 'Teams');
            break;
        case 'team':
            if ($me['role'] === 'psc_sales_manager' && count($parts) === 1) return psc_page_my_team($me);
            break;
        case 'manager-assignment':
            if ($admin && count($parts) === 1) return psc_page_manager_assignment();
            break;
        case 'hierarchy':
            if ($admin && count($parts) === 1) return psc_render('hierarchy', [], 'Reporting hierarchy');
            break;
        case 'meeting-sessions':
        case 'ldp-models':
        case 'system-settings':
            if ($admin && count($parts) === 1) return psc_render('planned', ['module' => PSC_PLANNED[$first]], PSC_PLANNED[$first][0]);
            break;
        case 'activity':
            if ($admin && count($parts) === 1) return psc_render('activity', [], 'Activity log');
            break;
        case 'account':
            if (count($parts) === 1) return psc_page_account($me);
            break;
    }
    status_header(404);
    psc_render('not-found', [], 'Not found');
}

/** Draws a CRM page inside the layout ('app' with menu, or 'auth' for sign-in pages). */
function psc_render($view, $vars, $title, $layout = 'app') {
    $vars['title'] = $title;
    extract($vars, EXTR_SKIP);
    ob_start();
    include PSC_DIR . "templates/$view.php";
    $content = ob_get_clean();
    include PSC_DIR . "templates/layout-$layout.php";
}

/** Runs a form handler: checks the nonce, catches errors for the form. Returns [errors, message]. */
function psc_handle($nonce_action, callable $fn) {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') return [[], ''];
    if (!isset($_POST['_psc_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_psc_nonce'])), $nonce_action)) {
        return [['_form' => 'This form expired. Reload the page and try again.'], ''];
    }
    try {
        $msg = $fn();
        return [[], is_string($msg) ? $msg : ''];
    } catch (PSC_Error $e) {
        return [[$e->field ?: '_form' => $e->getMessage()], ''];
    } catch (Throwable $e) {
        error_log('[payandserve-crm] ' . $e->getMessage());
        return [['_form' => 'Something went wrong. Try again.'], ''];
    }
}

function psc_nonce_field($action) {
    wp_nonce_field($action, '_psc_nonce');
}

// ---- Pages that handle forms ------------------------------------------------------------

function psc_page_login() {
    if (($me = psc_me())) psc_redirect();
    [$errors] = psc_handle('psc_login', function () {
        psc_login(psc_post('mobile'), isset($_POST['password']) ? (string) wp_unslash($_POST['password']) : '');
        psc_redirect();
    });
    psc_render('login', ['errors' => $errors], 'Sign in', 'auth');
}

function psc_page_dashboard($me) {
    $view = ['psc_admin' => 'dash-admin', 'psc_sales_manager' => 'dash-manager', 'psc_telecaller' => 'dash-telecaller'][$me['role']];
    psc_render($view, ['me' => $me], 'Dashboard');
}

function psc_page_customer_new($me) {
    [$errors] = psc_handle('psc_customer_new', function () {
        $id = psc_create_customer(wp_unslash($_POST));
        psc_redirect("customers/$id", ['created' => 1]);
    });
    psc_render('customer-new', ['me' => $me, 'errors' => $errors], 'Add customer');
}

function psc_page_customer($me, $id) {
    if (!psc_get_customer($id)) {
        status_header(404);
        return psc_render('not-found', [], 'Not found');
    }
    $errors = [];
    $message = '';
    $form = psc_post('_form');
    if ($form === 'update') {
        [$errors, $message] = psc_handle("psc_customer_update_$id", function () use ($id) {
            psc_log_customer_update($id, wp_unslash($_POST));
            psc_redirect("customers/$id", ['saved' => 'update']);
        });
    } elseif ($form === 'details') {
        [$errors, $message] = psc_handle("psc_customer_details_$id", function () use ($id) {
            psc_update_customer($id, wp_unslash($_POST));
            psc_redirect("customers/$id", ['saved' => 'details']);
        });
    }
    $customer = psc_get_customer($id);
    if (!$customer) psc_redirect('customers'); // reassigned away from someone who can no longer see it
    psc_render('customer', ['me' => $me, 'customer' => $customer, 'errors' => $errors, 'form' => $form], $customer['full_name']);
}

function psc_page_employee_new() {
    [$errors] = psc_handle('psc_employee_new', function () {
        $id = psc_create_employee([
            'full_name' => psc_post('full_name'), 'mobile' => psc_post('mobile'), 'role' => psc_post('role'),
            'password' => isset($_POST['password']) ? (string) wp_unslash($_POST['password']) : '',
            'manager_id' => psc_post('manager_id'), 'team_id' => psc_post('team_id'),
        ]);
        psc_redirect("employees/$id", ['created' => 1]);
    });
    psc_render('employee-new', ['errors' => $errors], 'Add employee');
}

function psc_page_employee($me, $id) {
    if (!psc_get_person($id)) {
        status_header(404);
        return psc_render('not-found', [], 'Not found');
    }
    $form = psc_post('_form');
    $handlers = [
        'details'  => fn() => psc_update_employee($id, ['full_name' => psc_post('full_name'), 'mobile' => psc_post('mobile'), 'role' => psc_post('role')]) ?? 'Details saved.',
        'active'   => fn() => psc_set_active($id, psc_post('active') === '1') ?? (psc_post('active') === '1' ? 'Account activated.' : 'Account deactivated. They were signed out everywhere.'),
        'password' => fn() => psc_admin_reset_password($id, (string) wp_unslash($_POST['password'] ?? ''), (string) wp_unslash($_POST['confirm_password'] ?? '')) ?? 'Password changed. Give the new password to the employee.',
        'manager'  => fn() => psc_set_reporting_manager($id, (int) psc_post('manager_id')) ?? 'Reporting manager saved.',
        'team'     => fn() => (psc_post('team_id') ? psc_add_team_member((int) psc_post('team_id'), $id) : null) ?? 'Team saved.',
    ];
    $errors = [];
    $message = '';
    if (isset($handlers[$form])) [$errors, $message] = psc_handle("psc_employee_{$form}_$id", $handlers[$form]);
    psc_render('employee', ['me' => $me, 'person' => psc_get_person($id), 'errors' => $errors, 'message' => $message, 'form' => $form], 'Employee');
}

function psc_page_team_new() {
    [$errors] = psc_handle('psc_team_new', function () {
        $id = psc_create_team(['name' => psc_post('name'), 'description' => psc_post('description'), 'manager_id' => psc_post('manager_id')]);
        psc_redirect("teams/$id", ['created' => 1]);
    });
    psc_render('team-new', ['errors' => $errors], 'New team');
}

function psc_page_team($id) {
    if (!psc_get_team($id)) {
        status_header(404);
        return psc_render('not-found', [], 'Not found');
    }
    $form = psc_post('_form');
    $handlers = [
        'details' => fn() => psc_update_team($id, ['name' => psc_post('name'), 'description' => psc_post('description'), 'is_active' => psc_post('is_active')]) ?? 'Team saved.',
        'manager' => fn() => psc_set_team_manager($id, (int) psc_post('manager_id')) ?? 'Team manager saved.',
        'add'     => fn() => psc_add_team_member($id, (int) psc_post('user_id')) ?? 'Member added.',
        'remove'  => fn() => psc_remove_team_member($id, (int) psc_post('user_id')) ?? 'Member removed from the team.',
    ];
    $errors = [];
    $message = '';
    if (isset($handlers[$form])) [$errors, $message] = psc_handle("psc_team_{$form}_$id", $handlers[$form]);
    psc_render('team', ['team' => psc_get_team($id), 'errors' => $errors, 'message' => $message, 'form' => $form], 'Team');
}

function psc_page_manager_assignment() {
    [$errors, $message] = psc_handle('psc_manager_assignment', function () {
        $tid = (int) ($_POST['telecaller_id'] ?? 0);
        $mid = (int) ($_POST['manager_id'] ?? 0);
        psc_set_reporting_manager($tid, $mid);
        $t = psc_profile($tid);
        return $mid ? 'Reporting manager saved for ' . $t['full_name'] . '.' : $t['full_name'] . ' no longer has a reporting manager.';
    });
    psc_render('manager-assignment', ['errors' => $errors, 'message' => $message], 'Manager assignment');
}

function psc_page_my_team($me) {
    [$errors, $message] = psc_handle('psc_my_team', function () {
        $team_id = (int) ($_POST['team_id'] ?? 0);
        $user_id = (int) ($_POST['user_id'] ?? 0);
        if (($_POST['_form'] ?? '') === 'remove') {
            $p = psc_manager_remove_member($team_id, $user_id);
            return $p['full_name'] . ' was taken out of your team.';
        }
        if (!$user_id) throw new PSC_Error('Choose a Telecaller to add.', 'user_id');
        $p = psc_manager_add_member($team_id, $user_id);
        return $p['full_name'] . ' joined your team.';
    });
    psc_render('my-team', ['me' => $me, 'errors' => $errors, 'message' => $message], 'My team');
}

function psc_page_account($me) {
    [$errors, $message] = psc_handle('psc_account_password', function () use ($me) {
        psc_change_own_password(
            $me,
            (string) wp_unslash($_POST['current_password'] ?? ''),
            (string) wp_unslash($_POST['new_password'] ?? ''),
            (string) wp_unslash($_POST['confirm_password'] ?? '')
        );
        return 'Password changed. You stay signed in here; other devices were signed out.';
    });
    psc_render('account', ['me' => $me, 'errors' => $errors, 'message' => $message], 'My profile');
}
