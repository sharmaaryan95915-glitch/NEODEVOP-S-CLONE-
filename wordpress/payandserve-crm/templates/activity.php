<?php
defined('ABSPATH') || exit;
$rows = psc_list_audit(200);
psc_page_header('Activity log', 'Every sign-in and change in the CRM, newest first. Entries cannot be edited or deleted from the CRM.');
?>
<section class="card">
  <?php if (!$rows) : ?><p class="empty muted">No activity yet.</p><?php else : ?><div class="table-wrap"><table class="table">
    <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col" class="hide-sm">Record</th></tr></thead>
    <tbody><?php foreach ($rows as $a) :
      $link = $a['entity_id'] ? ['employee' => 'employees/', 'team' => 'teams/', 'customer' => 'customers/'][$a['entity_type']] ?? null : null; ?>
      <tr>
        <td class="nowrap small"><?php echo psc_h(psc_datetime($a['created_at'])); ?></td>
        <td><?php echo psc_h($a['actor_name'] ?: 'System'); ?></td>
        <td><?php echo psc_h(psc_action_label($a['action'])); ?></td>
        <td class="hide-sm"><?php echo $link ? '<a href="' . esc_url(psc_url($link . $a['entity_id'])) . '">' . psc_h(ucfirst($a['entity_type'])) . ' #' . (int) $a['entity_id'] . '</a>' : '—'; ?></td>
      </tr>
    <?php endforeach; ?></tbody>
  </table></div><?php endif; ?>
</section>
