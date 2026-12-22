<?php
defined('ABSPATH') || exit;
[$label, $icon, $purpose] = $module;
psc_page_header($label);
?>
<section class="card planned">
  <span class="badge-icon"><?php echo psc_icon($icon); ?></span>
  <h2>Arrives in Phase 2</h2>
  <p class="muted"><?php echo psc_h($purpose); ?></p>
</section>
