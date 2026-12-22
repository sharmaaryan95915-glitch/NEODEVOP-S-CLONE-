<?php
// Every visit is sent to the CRM by functions.php; this file is only reached if something stops that.
defined('ABSPATH') || exit;
wp_safe_redirect(function_exists('psc_url') ? psc_url() : home_url('/crm/'));
exit;
