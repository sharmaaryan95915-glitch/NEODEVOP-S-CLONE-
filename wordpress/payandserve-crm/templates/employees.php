<?php
defined('ABSPATH') || exit;
$f = ['q' => psc_get('q'), 'role' => psc_get('role'), 'status' => psc_get('status')];
$filters = ['q' => $f['q'], 'role' => isset(PSC_ROLES[$f['role']]) ? $f['role'] : ''];
if ($f['status'] === 'active') $filters['active'] = true;
if ($f['status'] === 'inactive') $filters['active'] = false;
$people = psc_list_people($me, $filters);
psc_page_header('Employees', 'Everyone with access to the CRM. Only Admins add people.', psc_button_link('employees/new', 'Add employee', 'primary', 'plus'));
?>
<section class="card">
  <form class="filters" method="get" action="<?php echo esc_url(psc_url('employees')); ?>" role="search">
    <?php if (!get_option('permalink_structure')) : ?><input type="hidden" name="psc_route" value="employees"><?php endif; ?>
    <div class="search"><?php echo psc_icon('search'); ?><input name="q" value="<?php echo esc_attr($f['q']); ?>" placeholder="Name or mobile" aria-label="Search employees"></div>
    <?php echo psc_select('role', ['' => 'All roles'] + PSC_ROLES, $f['role'], ['aria-label' => 'Role']); ?>
    <?php echo psc_select('status', ['' => 'Any status', 'active' => 'Active', 'inactive' => 'Inactive'], $f['status'], ['aria-label' => 'Status']); ?>
    <button class="btn btn-secondary" type="submit">Search</button>
  </form>
  <?php if (!$people) : ?><div class="empty"><h2>No employees match</h2><p class="muted">Try another search.</p></div><?php else : ?>
  <div class="table-wrap">
    <table class="table">
      <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col" class="hide-sm">Team</th><th scope="col" class="hide-sm">Reports to</th><th scope="col">Status</th></tr></thead>
      <tbody>
      <?php foreach ($people as $p) : ?>
        <tr>
          <td><a class="person" href="<?php echo esc_url(psc_url('employees/' . $p['id'])); ?>"><span class="avatar"><?php echo psc_h(psc_initials($p['full_name'])); ?></span><span><strong><?php echo psc_h($p['full_name']); ?></strong><small class="muted tabular"><?php echo psc_h(psc_format_mobile($p['mobile'])); ?></small></span></a></td>
          <td><?php echo psc_role_badge($p['role']); ?></td>
          <td class="hide-sm"><?php echo psc_h($p['team_name'] ?: '—'); ?></td>
          <td class="hide-sm"><?php echo psc_h($p['manager_name'] ?: '—'); ?></td>
          <td><?php echo psc_active_badge($p['is_active']); ?></td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
  </div>
  <?php endif; ?>
</section>
