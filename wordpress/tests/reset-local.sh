#!/bin/sh
# Wipes the plugin's data from the LOCAL test WordPress (database "wp"). Never run against a real site.
mysql -uroot wp -e "drop table if exists wp_psc_audit_log, wp_psc_customer_updates, wp_psc_customers, wp_psc_manager_links, wp_psc_team_members, wp_psc_teams;
 delete from wp_options where option_name in ('psc_settings','psc_db_version');
 delete m from wp_usermeta m join wp_users u on u.ID = m.user_id where u.user_login <> 'siteadmin';
 delete from wp_users where user_login <> 'siteadmin';"
curl -s -o /dev/null "${BASE:-http://localhost:8080}/"
