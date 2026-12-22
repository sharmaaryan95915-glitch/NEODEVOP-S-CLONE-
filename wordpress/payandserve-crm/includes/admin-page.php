<?php
defined('ABSPATH') || exit;

/*
 * wp-admin > Pay&Serve CRM. For WordPress Administrators (the people who manage the site):
 *   Customize   logo, sign-in picture, colours, names, texts, customer stages, districts
 *   CRM Admins  create a CRM Admin account (needed once, to start using the CRM)
 */

add_action('admin_menu', function () {
    add_menu_page('Pay&Serve CRM', 'Pay&Serve CRM', 'manage_options', 'psc-customize', 'psc_admin_customize_page', 'dashicons-groups', 3);
    add_submenu_page('psc-customize', 'Customize the CRM', 'Customize', 'manage_options', 'psc-customize', 'psc_admin_customize_page');
    add_submenu_page('psc-customize', 'CRM Admin accounts', 'CRM Admins', 'manage_options', 'psc-admins', 'psc_admin_accounts_page');
});

add_action('admin_enqueue_scripts', function ($hook) {
    if (strpos($hook, 'psc-') === false) return;
    wp_enqueue_media();
    wp_enqueue_style('wp-color-picker');
    wp_enqueue_script('psc-admin', PSC_URL . 'assets/admin.js', ['jquery', 'wp-color-picker'], PSC_VERSION, true);
    wp_enqueue_style('psc-admin', PSC_URL . 'assets/admin.css', [], PSC_VERSION);
});

// "Open the CRM" link in the WordPress toolbar for site Administrators.
add_action('admin_bar_menu', function ($bar) {
    if (current_user_can('manage_options')) $bar->add_node(['id' => 'psc-open', 'title' => 'Open the CRM', 'href' => psc_url()]);
}, 80);

add_action('admin_post_psc_save_customize', 'psc_save_customize');

function psc_save_customize() {
    if (!current_user_can('manage_options')) wp_die('Only site Administrators can change these settings.', 403);
    check_admin_referer('psc_customize');
    $in = wp_unslash($_POST);
    $old = get_option('psc_settings', []);
    $s = psc_settings();
    $errors = [];

    $s['company_name'] = mb_substr(sanitize_text_field($in['company_name'] ?? ''), 0, 40) ?: 'Pay&Serve';
    $s['product_name'] = mb_substr(sanitize_text_field($in['product_name'] ?? ''), 0, 40);
    foreach (['logo_id', 'login_image_id'] as $k) {
        $id = (int) ($in[$k] ?? 0);
        $s[$k] = $id && wp_attachment_is_image($id) ? $id : 0;
    }
    foreach (PSC_COLORS as $k => [$label, $def]) {
        $v = strtolower(trim($in['colors'][$k] ?? ''));
        if (preg_match('/^#[0-9a-f]{6}$/', $v)) $s['colors'][$k] = $v;
        else $errors[] = "$label: pick a colour.";
    }
    foreach (PSC_TEXTS as $k => [$label, $def]) {
        $v = sanitize_textarea_field($in['texts'][$k] ?? '');
        $s['texts'][$k] = mb_substr(trim($v), 0, 300);
    }

    // Stages: keys never change, so existing customers keep their stage when it is renamed.
    $stages = [];
    $seen = [];
    foreach ((array) ($in['stages'] ?? []) as $row) {
        $label = mb_substr(sanitize_text_field($row['label'] ?? ''), 0, 40);
        $key = sanitize_key($row['key'] ?? '');
        if ($label === '') continue;
        if ($key === '' || isset($seen[$key])) {
            // A new stage gets a key that no stage, present or past, has used
            $base = substr(trim(preg_replace('/[^a-z0-9]+/', '_', strtolower(remove_accents($label))), '_') ?: 'stage', 0, 36);
            $key = $base;
            for ($i = 2; isset($seen[$key]) || isset(psc_stages()[$key]); $i++) $key = substr($base, 0, 34) . "_$i";
        }
        $seen[$key] = true;
        $closed = !empty($row['closed']) ? 1 : 0;
        $stages[] = [
            'key' => $key, 'label' => $label, 'hint' => mb_substr(sanitize_text_field($row['hint'] ?? ''), 0, 120),
            'tone' => isset(PSC_TONES[$row['tone'] ?? '']) ? $row['tone'] : 'grey',
            'needs_date' => $closed ? 0 : (!empty($row['needs_date']) ? 1 : 0), 'closed' => $closed, 'active' => !empty($row['active']) ? 1 : 0,
            'order' => (int) ($row['order'] ?? 0),
        ];
    }
    usort($stages, fn($a, $b) => $a['order'] <=> $b['order']);
    $stages = array_map(function ($st) { unset($st['order']); return $st; }, $stages);
    // A stage that customers use cannot disappear; it is kept and switched off instead.
    global $wpdb;
    $used = $wpdb->get_col("SELECT DISTINCT status FROM " . psc_t('customers') . " UNION SELECT DISTINCT status FROM " . psc_t('customer_updates'));
    foreach (psc_stages() as $k => $st) {
        if (!isset($seen[$k]) && in_array($k, $used, true)) {
            $stages[] = ['active' => 0] + $st;
            $errors[] = "“{$st['label']}” is used by customers, so it was switched off instead of deleted.";
        }
    }
    $open = array_filter($stages, fn($st) => $st['active'] && !$st['closed']);
    if (!$open) $errors[] = 'Keep at least one open stage switched on; the stages were not changed.';
    else $s['stages'] = $stages;

    $districts = array_unique(array_filter(array_map(fn($d) => mb_substr(trim(sanitize_text_field($d)), 0, 80), preg_split('/[\r\n,]+/', $in['districts'] ?? ''))));
    $s['districts'] = array_values(array_slice($districts, 0, 1000));

    update_option('psc_settings', $s, true);
    psc_audit('settings.updated', 'settings', null, ['changed' => array_keys(array_filter($s, fn($v, $k) => ($old[$k] ?? null) !== $v, ARRAY_FILTER_USE_BOTH))]);
    set_transient('psc_customize_notice_' . get_current_user_id(), $errors ?: ['ok'], 60);
    wp_safe_redirect(admin_url('admin.php?page=psc-customize'));
    exit;
}

function psc_admin_media_field($name, $id, $label, $hint) {
    $url = $id ? wp_get_attachment_image_url($id, 'medium') : '';
    ?>
    <tr><th scope="row"><?php echo esc_html($label); ?></th><td>
      <div class="psc-media" data-psc-media>
        <input type="hidden" name="<?php echo esc_attr($name); ?>" value="<?php echo (int) $id; ?>">
        <div class="psc-media-preview"><?php if ($url) : ?><img src="<?php echo esc_url($url); ?>" alt=""><?php else : ?><span>No picture</span><?php endif; ?></div>
        <button type="button" class="button" data-psc-pick>Choose picture</button>
        <button type="button" class="button-link-delete" data-psc-clear<?php echo $id ? '' : ' hidden'; ?>>Remove</button>
        <p class="description"><?php echo esc_html($hint); ?></p>
      </div>
    </td></tr>
    <?php
}

function psc_admin_customize_page() {
    if (!current_user_can('manage_options')) return;
    $s = psc_settings();
    $notice = get_transient('psc_customize_notice_' . get_current_user_id());
    delete_transient('psc_customize_notice_' . get_current_user_id());
    ?>
    <div class="wrap psc-wrap">
      <h1>Customize the CRM</h1>
      <p>Changes go live for everyone as soon as you save. Staff use the CRM at <a href="<?php echo esc_url(psc_url()); ?>" target="_blank"><?php echo esc_html(psc_url()); ?></a>.
        <?php if (!defined('PSC_THEME_MODE')) : ?>Your public website pages, menus and pictures are edited as usual under <a href="<?php echo esc_url(admin_url('edit.php?post_type=page')); ?>">Pages</a> and <a href="<?php echo esc_url(admin_url('customize.php')); ?>">Appearance</a>.<?php endif; ?></p>
      <?php if ($notice === ['ok']) : ?><div class="notice notice-success"><p>Saved. The changes are live.</p></div>
      <?php elseif ($notice) : ?><div class="notice notice-warning"><p>Saved, with notes:</p><ul><?php foreach ($notice as $n) echo '<li>' . esc_html($n) . '</li>'; ?></ul></div><?php endif; ?>

      <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="psc_save_customize">
        <?php wp_nonce_field('psc_customize'); ?>

        <h2>Brand</h2>
        <table class="form-table" role="presentation">
          <tr><th scope="row"><label for="company_name">Company name</label></th><td><input class="regular-text" id="company_name" name="company_name" value="<?php echo esc_attr($s['company_name']); ?>" maxlength="40"></td></tr>
          <tr><th scope="row"><label for="product_name">App name</label></th><td><input class="regular-text" id="product_name" name="product_name" value="<?php echo esc_attr($s['product_name']); ?>" maxlength="40"><p class="description">Shown under the company name next to the logo.</p></td></tr>
          <?php psc_admin_media_field('logo_id', (int) $s['logo_id'], 'Logo', 'Square picture; PNG with a transparent background works best. Without one, the site logo (Appearance) or the Pay&Serve logo is used.'); ?>
          <?php psc_admin_media_field('login_image_id', (int) $s['login_image_id'], 'Sign-in picture', 'Shown behind the headline on the sign-in page. Wide photos work best. Without one, the brand pattern is shown.'); ?>
          <?php foreach (PSC_COLORS as $k => [$label, $def]) : ?>
            <tr><th scope="row"><label for="<?php echo esc_attr($k); ?>"><?php echo esc_html($label); ?></label></th><td><input id="<?php echo esc_attr($k); ?>" name="colors[<?php echo esc_attr($k); ?>]" value="<?php echo esc_attr($s['colors'][$k]); ?>" data-psc-color data-default-color="<?php echo esc_attr($def); ?>"></td></tr>
          <?php endforeach; ?>
        </table>

        <h2>Texts</h2>
        <p>Leave a box empty to bring back the original wording.</p>
        <table class="form-table" role="presentation">
          <?php foreach (PSC_TEXTS as $k => [$label, $def]) : ?>
            <tr><th scope="row"><label for="text-<?php echo esc_attr($k); ?>"><?php echo esc_html($label); ?></label></th>
              <td><textarea class="large-text" rows="2" id="text-<?php echo esc_attr($k); ?>" name="texts[<?php echo esc_attr($k); ?>]"><?php echo esc_textarea($s['texts'][$k] === $def ? '' : $s['texts'][$k]); ?></textarea><p class="description">Original: <?php echo esc_html($def); ?></p></td></tr>
          <?php endforeach; ?>
        </table>

        <h2>Customer stages</h2>
        <p>Rename, recolour, reorder, add or switch off stages. A stage customers have used can only be switched off, not deleted. To delete an unused stage, clear its name.</p>
        <table class="widefat psc-stages" data-psc-stages>
          <thead><tr><th>Order</th><th>Name</th><th>Help text</th><th>Colour</th><th>Needs a follow-up date</th><th>Closed (no more calls)</th><th>On</th></tr></thead>
          <tbody>
          <?php $i = 0; foreach (array_merge($s['stages'], [['key' => '', 'label' => '', 'hint' => '', 'tone' => 'grey', 'needs_date' => 0, 'closed' => 0, 'active' => 1]]) as $st) : $i++; $n = "stages[$i]"; ?>
            <tr<?php echo $st['key'] === '' ? ' class="psc-new-row"' : ''; ?>>
              <td><input type="number" name="<?php echo $n; ?>[order]" value="<?php echo $i * 10; ?>" class="small-text"><input type="hidden" name="<?php echo $n; ?>[key]" value="<?php echo esc_attr($st['key']); ?>"></td>
              <td><input name="<?php echo $n; ?>[label]" value="<?php echo esc_attr($st['label']); ?>" maxlength="40" placeholder="<?php echo $st['key'] === '' ? 'New stage name' : ''; ?>"></td>
              <td><input name="<?php echo $n; ?>[hint]" value="<?php echo esc_attr($st['hint'] ?? ''); ?>" maxlength="120" class="regular-text"></td>
              <td><select name="<?php echo $n; ?>[tone]"><?php foreach (PSC_TONES as $tk => $tl) echo '<option value="' . esc_attr($tk) . '"' . selected($st['tone'], $tk, false) . '>' . esc_html($tl) . '</option>'; ?></select></td>
              <td><input type="checkbox" name="<?php echo $n; ?>[needs_date]" value="1"<?php checked(!empty($st['needs_date'])); ?>></td>
              <td><input type="checkbox" name="<?php echo $n; ?>[closed]" value="1"<?php checked(!empty($st['closed'])); ?>></td>
              <td><input type="checkbox" name="<?php echo $n; ?>[active]" value="1"<?php checked(!empty($st['active'])); ?>></td>
            </tr>
          <?php endforeach; ?>
          </tbody>
        </table>
        <p><button type="button" class="button" data-psc-add-stage>Add another stage</button></p>

        <h2>Districts</h2>
        <p>Suggestions shown while typing a customer's district. One per line. Staff can still type a district that is not listed.</p>
        <textarea name="districts" rows="8" class="large-text code"><?php echo esc_textarea(implode("\n", $s['districts'])); ?></textarea>

        <?php submit_button('Save changes'); ?>
      </form>
    </div>
    <?php
}

// ---- CRM Admin accounts ----------------------------------------------------------------

add_action('admin_post_psc_create_crm_admin', function () {
    if (!current_user_can('manage_options')) wp_die('Only site Administrators can create CRM Admins.', 403);
    check_admin_referer('psc_create_crm_admin');
    $in = wp_unslash($_POST);
    try {
        $name = psc_clean_name($in['full_name'] ?? '');
        if (mb_strlen($name) < 2) throw new PSC_Error('Enter the full name.');
        $mobile = psc_normalize_mobile($in['mobile'] ?? '');
        if (!$mobile) throw new PSC_Error('Enter a valid 10-digit mobile number.');
        if (get_user_by('login', $mobile)) throw new PSC_Error('This mobile number is already registered.');
        psc_validate_password((string) ($in['password'] ?? ''));
        $id = psc_tx(function () use ($name, $mobile, $in) {
            $id = wp_insert_user(['user_login' => $mobile, 'user_pass' => (string) $in['password'], 'display_name' => $name, 'nickname' => $name, 'first_name' => $name, 'role' => 'psc_admin']);
            if (is_wp_error($id)) throw new PSC_Error($id->get_error_message());
            update_user_meta($id, 'psc_active', '1');
            psc_audit('employee.created', 'employee', $id, ['full_name' => $name, 'role' => 'psc_admin', 'via' => 'wp-admin']);
            return $id;
        });
        set_transient('psc_admins_notice_' . get_current_user_id(), ['ok', "CRM Admin “{$name}” created. They sign in at " . psc_url('login') . ' with mobile ' . psc_format_mobile($mobile) . '.'], 60);
    } catch (PSC_Error $e) {
        set_transient('psc_admins_notice_' . get_current_user_id(), ['error', $e->getMessage()], 60);
    }
    wp_safe_redirect(admin_url('admin.php?page=psc-admins'));
    exit;
});

function psc_admin_accounts_page() {
    if (!current_user_can('manage_options')) return;
    $notice = get_transient('psc_admins_notice_' . get_current_user_id());
    delete_transient('psc_admins_notice_' . get_current_user_id());
    $admins = get_users(['role' => 'psc_admin', 'orderby' => 'display_name']);
    ?>
    <div class="wrap psc-wrap">
      <h1>CRM Admin accounts</h1>
      <p>CRM Admins add every other employee from inside the CRM. Create the first CRM Admin here; after that, CRM Admins can add more from the CRM.</p>
      <?php if ($notice) : ?><div class="notice notice-<?php echo $notice[0] === 'ok' ? 'success' : 'error'; ?>"><p><?php echo esc_html($notice[1]); ?></p></div><?php endif; ?>
      <h2>Current CRM Admins</h2>
      <?php if (!$admins) : ?><p><strong>None yet.</strong> Create one below to start using the CRM.</p><?php else : ?>
        <table class="widefat striped" style="max-width:640px"><thead><tr><th>Name</th><th>Mobile (sign-in)</th><th>Status</th></tr></thead><tbody>
        <?php foreach ($admins as $a) : ?><tr><td><?php echo esc_html($a->display_name); ?></td><td><?php echo esc_html(psc_format_mobile($a->user_login)); ?></td><td><?php echo psc_is_active_user($a->ID) ? 'Active' : 'Inactive'; ?></td></tr><?php endforeach; ?>
        </tbody></table>
      <?php endif; ?>
      <h2>Create a CRM Admin</h2>
      <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" autocomplete="off">
        <input type="hidden" name="action" value="psc_create_crm_admin">
        <?php wp_nonce_field('psc_create_crm_admin'); ?>
        <table class="form-table" role="presentation">
          <tr><th scope="row"><label for="psc-name">Full name</label></th><td><input class="regular-text" id="psc-name" name="full_name" required></td></tr>
          <tr><th scope="row"><label for="psc-mobile">Mobile number</label></th><td><input class="regular-text" id="psc-mobile" name="mobile" inputmode="numeric" required><p class="description">Used to sign in to the CRM.</p></td></tr>
          <tr><th scope="row"><label for="psc-password">Password</label></th><td><input class="regular-text" id="psc-password" name="password" type="password" autocomplete="new-password" required><p class="description">At least 8 characters, with letters and a number.</p></td></tr>
        </table>
        <?php submit_button('Create CRM Admin'); ?>
      </form>
    </div>
    <?php
}
