<?php
defined('ABSPATH') || exit;
$teams = psc_list_teams();
$people = psc_list_people($me, ['role' => 'psc_telecaller']);
psc_page_header('My team', 'The Telecallers who report to you and the teams you lead.');
?>
<?php foreach ($teams as $t) : ?><p class="muted">Team: <strong><?php echo psc_h($t['name']); ?></strong> · <?php echo (int) $t['member_count']; ?> members</p><?php endforeach; ?>
<section class="card">
  <?php if (!$people) : ?><div class="empty"><h2>Nobody reports to you yet</h2><p class="muted">Your Admin assigns Telecallers to you.</p></div>
  <?php else : ?><div class="table-wrap"><table class="table">
    <thead><tr><th scope="col">Name</th><th scope="col" class="hide-sm">Team</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Customers</span></th></tr></thead>
    <tbody><?php foreach ($people as $p) : ?>
      <tr>
        <td><span class="person"><span class="avatar"><?php echo psc_h(psc_initials($p['full_name'])); ?></span><span><strong><?php echo psc_h($p['full_name']); ?></strong><a class="small tabular" href="tel:+91<?php echo esc_attr($p['mobile']); ?>"><?php echo psc_h(psc_format_mobile($p['mobile'])); ?></a></span></span></td>
        <td class="hide-sm"><?php echo psc_h($p['team_name'] ?: '—'); ?></td>
        <td><?php echo psc_active_badge($p['is_active']); ?></td>
        <td><a href="<?php echo esc_url(psc_url('customers', ['owner' => $p['id']])); ?>">Customers</a></td>
      </tr>
    <?php endforeach; ?></tbody>
  </table></div><?php endif; ?>
</section>
