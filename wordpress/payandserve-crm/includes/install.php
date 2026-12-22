<?php
defined('ABSPATH') || exit;

/*
 * Tables (all InnoDB, so changes run in transactions).
 * Staff are WordPress users with a CRM role; the user name is their mobile number.
 * "One current team per person" and "one current manager per Telecaller" are enforced by
 * unique keys on columns that hold the person's id only while the row is current.
 */
function psc_install_tables() {
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $c = $wpdb->get_charset_collate();

    dbDelta("CREATE TABLE " . psc_t('teams') . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  name varchar(80) NOT NULL,
  description varchar(500) NULL,
  manager_id bigint(20) unsigned NULL,
  is_active tinyint(1) NOT NULL DEFAULT 1,
  created_at datetime NOT NULL,
  updated_at datetime NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY name (name),
  KEY manager_id (manager_id)
) ENGINE=InnoDB $c;");

    dbDelta("CREATE TABLE " . psc_t('team_members') . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  team_id bigint(20) unsigned NOT NULL,
  user_id bigint(20) unsigned NOT NULL,
  current_user_id bigint(20) unsigned NULL,
  started_at datetime NOT NULL,
  ended_at datetime NULL,
  started_by bigint(20) unsigned NULL,
  ended_by bigint(20) unsigned NULL,
  end_reason varchar(20) NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY one_current_team (current_user_id),
  KEY team_id (team_id),
  KEY user_id (user_id)
) ENGINE=InnoDB $c;");

    dbDelta("CREATE TABLE " . psc_t('manager_links') . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  manager_id bigint(20) unsigned NOT NULL,
  telecaller_id bigint(20) unsigned NOT NULL,
  current_telecaller_id bigint(20) unsigned NULL,
  started_at datetime NOT NULL,
  ended_at datetime NULL,
  started_by bigint(20) unsigned NULL,
  ended_by bigint(20) unsigned NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY one_current_manager (current_telecaller_id),
  KEY manager_id (manager_id),
  KEY telecaller_id (telecaller_id)
) ENGINE=InnoDB $c;");

    dbDelta("CREATE TABLE " . psc_t('customers') . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  full_name varchar(120) NOT NULL,
  mobile varchar(10) NOT NULL,
  district varchar(80) NULL,
  address varchar(500) NULL,
  status varchar(40) NOT NULL,
  rating tinyint(1) NULL,
  next_follow_up date NULL,
  owner_id bigint(20) unsigned NOT NULL,
  created_by bigint(20) unsigned NOT NULL,
  created_at datetime NOT NULL,
  updated_at datetime NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY mobile (mobile),
  KEY owner_id (owner_id),
  KEY status (status),
  KEY next_follow_up (next_follow_up)
) ENGINE=InnoDB $c;");

    dbDelta("CREATE TABLE " . psc_t('customer_updates') . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  customer_id bigint(20) unsigned NOT NULL,
  author_id bigint(20) unsigned NOT NULL,
  status varchar(40) NOT NULL,
  rating tinyint(1) NULL,
  next_follow_up date NULL,
  note text NULL,
  created_at datetime NOT NULL,
  PRIMARY KEY  (id),
  KEY customer_id (customer_id)
) ENGINE=InnoDB $c;");

    dbDelta("CREATE TABLE " . psc_t('audit_log') . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  actor_id bigint(20) unsigned NULL,
  action varchar(60) NOT NULL,
  entity_type varchar(30) NOT NULL,
  entity_id bigint(20) unsigned NULL,
  details longtext NULL,
  ip varchar(45) NULL,
  created_at datetime NOT NULL,
  PRIMARY KEY  (id),
  KEY created_at (created_at),
  KEY entity (entity_type,entity_id)
) ENGINE=InnoDB $c;");
}

function psc_activate() {
    psc_install_tables();
    psc_add_roles();
    psc_register_routes();
    flush_rewrite_rules();
    update_option('psc_db_version', PSC_DB_VERSION);
}

function psc_deactivate() {
    flush_rewrite_rules();
}

function psc_maybe_upgrade() {
    if (get_option('psc_db_version') !== PSC_DB_VERSION) psc_activate();
}
