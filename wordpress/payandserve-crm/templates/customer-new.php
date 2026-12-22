<?php
defined('ABSPATH') || exit;
$owners = array_diff_key(psc_assignable_owners(), [$me['id'] => 1]);
$self_label = 'Me (' . $me['full_name'] . ')';
psc_page_header('Add customer', 'Basic details first, then where the conversation stands.', '', ['customers', 'Customers']);
?>
<section class="card narrow"><div class="card-body">
  <form method="post" class="stack" novalidate>
    <?php psc_nonce_field('psc_customer_new'); psc_form_message($errors); ?>
    <?php include __DIR__ . '/part-customer-form.php'; ?>
    <div class="soft-box stack"><?php psc_stage_fields_html($errors, '', null, 'First conversation'); ?></div>
    <div class="form-foot"><button type="submit" class="btn btn-primary">Save customer</button></div>
  </form>
</div></section>
