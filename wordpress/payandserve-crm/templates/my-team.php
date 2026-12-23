<?php
defined('ABSPATH') || exit;
$led = array_filter(psc_list_teams(), fn($t) => (int) $t['manager_id'] === (int) $me['id'] && $t['is_active']);
$people = psc_list_people($me, ['role' => 'psc_telecaller']);
$free = psc_free_telecallers();
psc_page_header('My team', 'Add Telecallers to your team, see their work and open their customers.');
psc_form_message($errors, $message);
?>
<?php if (!$led) : ?>
  <section class="card"><div class="empty"><h2>You don't lead a team yet</h2><p class="muted">Ask your Admin to make you the manager of a team. Then you can add Telecallers to it here.</p></div></section>
<?php endif; ?>
<?php foreach ($led as $t) : $members = array_filter($people, fn($p) => (int) $p['team_id'] === (int) $t['id']); ?>
  <section class="card">
    <div class="card-head"><div><h2><?php echo psc_h($t['name']); ?></h2><p class="muted small"><?php echo count($members) . (count($members) === 1 ? ' Telecaller' : ' Telecallers'); ?></p></div></div>
    <div class="card-body">
      <form method="post" class="add-member">
        <?php psc_nonce_field('psc_my_team'); ?>
        <input type="hidden" name="_form" value="add"><input type="hidden" name="team_id" value="<?php echo (int) $t['id']; ?>">
        <label class="sr-only" for="user_id-<?php echo (int) $t['id']; ?>">Telecaller to add</label>
        <?php echo psc_select('user_id', ['' => $free ? 'Choose a Telecaller who is in no team' : 'No Telecallers without a team'] + $free, '', ['id' => 'user_id-' . (int) $t['id']] + ($free ? [] : ['disabled' => 'disabled'])); ?>
        <button type="submit" class="btn btn-primary"<?php echo $free ? '' : ' disabled'; ?>><?php echo psc_icon('plus'); ?>Add to team</button>
      </form>
      <p class="muted small" style="margin-top:8px">New Telecaller accounts are created by your Admin with a mobile number and password.</p>
    </div>
    <?php if (!$members) : ?><div class="empty"><p class="muted">No Telecallers in this team yet.</p></div>
    <?php else : ?><div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Customers</span></th><th scope="col"><span class="sr-only">Remove</span></th></tr></thead>
      <tbody><?php foreach ($members as $p) : ?>
        <tr>
          <td><span class="person"><span class="avatar"><?php echo psc_h(psc_initials($p['full_name'])); ?></span><span><strong><?php echo psc_h($p['full_name']); ?></strong><a class="small tabular block" href="tel:+91<?php echo esc_attr($p['mobile']); ?>"><?php echo psc_h(psc_format_mobile($p['mobile'])); ?></a></span></span></td>
          <td><?php echo psc_active_badge($p['is_active']); ?></td>
          <td><a href="<?php echo esc_url(psc_url('customers', ['owner' => $p['id']])); ?>">Customers</a></td>
          <td class="num"><form method="post" style="margin:0"><?php psc_nonce_field('psc_my_team'); ?><input type="hidden" name="_form" value="remove"><input type="hidden" name="team_id" value="<?php echo (int) $t['id']; ?>"><input type="hidden" name="user_id" value="<?php echo (int) $p['id']; ?>"><button type="submit" class="btn btn-secondary btn-sm" data-confirm="Take <?php echo esc_attr($p['full_name']); ?> out of <?php echo esc_attr($t['name']); ?>? Their customers stay with them.">Remove</button></form></td>
        </tr>
      <?php endforeach; ?></tbody>
    </table></div><?php endif; ?>
  </section>
<?php endforeach; ?>
<?php $others = array_filter($people, fn($p) => !in_array((int) $p['team_id'], array_map('intval', array_column($led, 'id')), true)); ?>
<?php if ($others) : ?>
  <section class="card">
    <div class="card-head"><div><h2>Also reporting to you</h2><p class="muted small">Telecallers outside your teams whom your Admin assigned to you.</p></div></div>
    <div class="table-wrap"><table class="table"><tbody><?php foreach ($others as $p) : ?>
      <tr><td><strong><?php echo psc_h($p['full_name']); ?></strong><small class="muted block"><?php echo psc_h($p['team_name'] ?: 'Not in a team'); ?></small></td><td><?php echo psc_active_badge($p['is_active']); ?></td><td class="num"><a href="<?php echo esc_url(psc_url('customers', ['owner' => $p['id']])); ?>">Customers</a></td></tr>
    <?php endforeach; ?></tbody></table></div>
  </section>
<?php endif; ?>
