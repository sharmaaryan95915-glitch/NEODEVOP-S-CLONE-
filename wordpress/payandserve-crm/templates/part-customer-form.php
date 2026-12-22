<?php
defined('ABSPATH') || exit;
// Expects $errors, $owners, optional $customer (edit) and $self_label (new)
$c = $customer ?? null;
$districts = psc_districts();
?>
<div class="grid-fields">
  <?php psc_field('Customer name', 'full_name', psc_input('full_name', psc_old('full_name', $c['full_name'] ?? ''), ['autocomplete' => 'off', 'maxlength' => 120, 'required' => true]), $errors, '', true); ?>
  <?php psc_field('Mobile number', 'mobile', psc_input('mobile', psc_old('mobile', $c['mobile'] ?? ''), ['type' => 'tel', 'inputmode' => 'numeric', 'maxlength' => 16, 'placeholder' => '10-digit mobile number', 'class' => 'tabular', 'required' => true]), $errors, '', true); ?>
</div>
<?php psc_field('District', 'district', psc_input('district', psc_old('district', $c['district'] ?? ''), ['maxlength' => 80, 'autocomplete' => 'off', 'list' => $districts ? 'district-options' : null])
    . ($districts ? '<datalist id="district-options">' . implode('', array_map(fn($d) => '<option value="' . esc_attr($d) . '">', $districts)) . '</datalist>' : ''), $errors); ?>
<?php psc_field('Address', 'address', psc_textarea('address', psc_old('address', $c['address'] ?? ''), ['maxlength' => 500, 'rows' => 2]), $errors); ?>
<?php if ($owners) :
    $opts = $c ? [] : ['' => $self_label ?? 'Me'];
    if ($c && !isset($owners[$c['owner_id']])) $opts[$c['owner_id']] = $c['owner_name'];
    $opts += $owners;
    psc_field('Assigned to', 'owner_id', psc_select('owner_id', $opts, psc_old('owner_id', $c['owner_id'] ?? '')), $errors, 'The person responsible for calling this customer.');
endif; ?>
