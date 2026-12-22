<?php
/**
 * Plugin Name:       Pay&Serve LDP CRM
 * Description:       Partner acquisition CRM for the Pay&Serve LDP team: Admins, Sales Managers and Telecallers, teams, customers and an activity log. Staff use it at /crm on your site.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      7.4
 * Author:            Pay&Serve
 * License:           GPL-2.0-or-later
 * Text Domain:       payandserve-crm
 */

defined('ABSPATH') || exit;

define('PSC_VERSION', '1.0.0');
define('PSC_DB_VERSION', '1');
define('PSC_FILE', __FILE__);
define('PSC_DIR', plugin_dir_path(__FILE__));
define('PSC_URL', plugin_dir_url(__FILE__));

require_once PSC_DIR . 'includes/helpers.php';
require_once PSC_DIR . 'includes/install.php';
require_once PSC_DIR . 'includes/roles.php';
require_once PSC_DIR . 'includes/settings.php';
require_once PSC_DIR . 'includes/audit.php';
require_once PSC_DIR . 'includes/scope.php';
require_once PSC_DIR . 'includes/auth.php';
require_once PSC_DIR . 'includes/employees.php';
require_once PSC_DIR . 'includes/teams.php';
require_once PSC_DIR . 'includes/customers.php';
require_once PSC_DIR . 'includes/ui.php';
require_once PSC_DIR . 'includes/router.php';
require_once PSC_DIR . 'includes/admin-page.php';

register_activation_hook(__FILE__, 'psc_activate');
register_deactivation_hook(__FILE__, 'psc_deactivate');

// After an update: create new tables and roles once WordPress (and its rewrite rules) is ready.
add_action('init', 'psc_maybe_upgrade', 20);
