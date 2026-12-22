<?php
defined('ABSPATH') || exit;
$c = $customer;
$updates = psc_customer_updates($c['id']);
$owners = $me['role'] === 'psc_telecaller' ? [] : psc_assignable_owners();
$saved = psc_get('saved');
psc_page_header(
    $c['full_name'],
    '<span class="line">' . psc_stage_badge($c['status']) . psc_stars($c['rating']) . '</span>',
    '<a class="btn btn-primary" href="tel:+91' . esc_attr($c['mobile']) . '">' . psc_icon('phone') . 'Call ' . psc_h(psc_format_mobile($c['mobile'])) . '</a>',
    ['customers', 'Customers']
);
?>
<?php if (psc_get('created')) : ?><p class="alert alert-ok" role="status">Customer saved. Log each call below to keep the history.</p><?php endif; ?>
<?php if ($saved === 'update') : ?><p class="alert alert-ok" role="status">Update saved.</p><?php endif; ?>
<?php if ($saved === 'details') : ?><p class="alert alert-ok" role="status">Customer details saved.</p><?php endif; ?>
<div class="grid-side">
  <div class="stack-lg">
    <section class="card">
      <div class="card-head"><div><h2>Log an update</h2><p class="muted small">Change the stage, stars or follow-up date after each call.</p></div></div>
      <div class="card-body">
        <form method="post" class="stack" novalidate>
          <input type="hidden" name="_form" value="update">
          <?php psc_nonce_field('psc_customer_update_' . $c['id']); ?>
          <?php $e = $form === 'update' ? $errors : []; psc_form_message($e); ?>
          <?php
          if ($form !== 'update') { $keep = $_POST; $_POST = []; }
          psc_stage_fields_html($e, $c['status'], $c['rating'], 'What happened on this call?');
          if ($form !== 'update') $_POST = $keep;
          ?>
          <div class="form-foot"><button type="submit" class="btn btn-primary">Save update</button></div>
        </form>
      </div>
    </section>
    <section class="card">
      <div class="card-head"><h2>History (<?php echo count($updates); ?>)</h2></div>
      <?php if (!$updates) : ?><p class="empty muted">No updates yet.</p><?php else : ?>
        <ol class="timeline">
          <?php foreach ($updates as $u) : ?>
            <li>
              <div class="line"><?php echo psc_stage_badge($u['status']); ?><?php if ($u['rating']) echo psc_stars($u['rating']); ?><span class="muted small push"><?php echo psc_h(psc_datetime($u['created_at'])); ?></span></div>
              <?php if ($u['note']) : ?><p class="note-text"><?php echo nl2br(psc_h($u['note'])); ?></p><?php endif; ?>
              <p class="muted small"><?php echo psc_h($u['author_name']); ?><?php if ($u['next_follow_up']) echo psc_h(' · next follow-up ' . psc_date($u['next_follow_up'])); ?></p>
            </li>
          <?php endforeach; ?>
        </ol>
      <?php endif; ?>
    </section>
  </div>
  <section class="card">
    <div class="card-head"><h2>Details</h2></div>
    <dl class="details card-body">
      <div><dt>Mobile</dt><dd class="tabular"><?php echo psc_h(psc_format_mobile($c['mobile'])); ?></dd></div>
      <div><dt>District</dt><dd><?php echo psc_h($c['district'] ?: '—'); ?></dd></div>
      <div><dt>Address</dt><dd><?php echo $c['address'] ? nl2br(psc_h($c['address'])) : '—'; ?></dd></div>
      <div><dt>Stage</dt><dd><?php echo psc_h(psc_stage_label($c['status'])); ?></dd></div>
      <div><dt>Next follow-up</dt><dd><?php echo $c['next_follow_up'] ? psc_follow_up($c['next_follow_up']) : '—'; ?></dd></div>
      <div><dt>Assigned to</dt><dd><?php echo psc_h($c['owner_name']); ?></dd></div>
      <div><dt>Added</dt><dd><?php echo psc_h(psc_datetime($c['created_at']) . ' by ' . $c['created_by_name']); ?></dd></div>
    </dl>
    <details class="edit"<?php echo $form === 'details' ? ' open' : ''; ?>>
      <summary>Edit details</summary>
      <form method="post" class="stack card-body" novalidate>
        <input type="hidden" name="_form" value="details">
        <?php psc_nonce_field('psc_customer_details_' . $c['id']); ?>
        <?php
        $e = $form === 'details' ? $errors : [];
        psc_form_message($e);
        $customer = $c;
        $errors_backup = $errors; $errors = $e;
        if ($form !== 'details') { $keep = $_POST; $_POST = []; }
        include __DIR__ . '/part-customer-form.php';
        if ($form !== 'details') $_POST = $keep;
        $errors = $errors_backup;
        ?>
        <div class="form-foot"><button type="submit" class="btn btn-primary">Save details</button></div>
      </form>
    </details>
  </section>
</div>
