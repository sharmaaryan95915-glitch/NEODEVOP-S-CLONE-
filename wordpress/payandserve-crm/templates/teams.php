<?php
defined('ABSPATH') || exit;
$teams = psc_list_teams();
psc_page_header('Teams', 'Each team has one Sales Manager and its Telecallers.', psc_button_link('teams/new', 'New team', 'primary', 'plus'));
?>
<section class="card">
  <?php if (!$teams) : ?><div class="empty"><h2>No teams yet</h2><p class="muted">Create a team, then add a manager and Telecallers.</p><?php echo psc_button_link('teams/new', 'Create the first team', 'primary', 'plus'); ?></div>
  <?php else : ?><div class="table-wrap"><table class="table">
    <thead><tr><th scope="col">Team</th><th scope="col">Manager</th><th scope="col" class="num">Members</th><th scope="col">Status</th></tr></thead>
    <tbody><?php foreach ($teams as $t) : ?>
      <tr>
        <td><a href="<?php echo esc_url(psc_url('teams/' . $t['id'])); ?>"><strong><?php echo psc_h($t['name']); ?></strong></a><?php if ($t['description']) : ?><small class="muted block"><?php echo psc_h($t['description']); ?></small><?php endif; ?></td>
        <td><?php echo $t['manager_name'] ? psc_h($t['manager_name']) : '<span class="warn">No manager</span>'; ?></td>
        <td class="num"><?php echo (int) $t['member_count']; ?></td>
        <td><?php echo $t['is_active'] ? psc_badge('Open', 'green') : psc_badge('Closed', 'grey'); ?></td>
      </tr>
    <?php endforeach; ?></tbody>
  </table></div><?php endif; ?>
</section>
