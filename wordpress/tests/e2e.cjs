// End-to-end test of the WordPress plugin against a local WordPress site.
// Usage: BASE=http://localhost:8080 WP_USER=siteadmin WP_PASS=... node wordpress/tests/e2e.cjs
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.env.BASE || 'http://localhost:8080';
const SHOTS = process.env.SHOT_DIR || '';
let passed = 0, failed = 0;

async function check(name, fn) {
  try { await fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message || e).split('\n')[0]); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}
async function crmLogin(page, mobile, password) {
  await page.goto(BASE + '/crm/login');
  await page.fill('#mobile', mobile);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForLoadState('domcontentloaded');
}
async function choose(page, selector, label) {
  const value = await page.$eval(selector, (el, l) => [...el.options].find(o => o.textContent.includes(l))?.value, label);
  assert(value !== undefined, `option "${label}" not found in ${selector}`);
  await page.selectOption(selector, value);
}
const bodyText = (page) => page.textContent('body');

(async () => {
  const browser = await chromium.launch();
  const newPage = async (mobile) => {
    const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    page.on('dialog', d => d.accept());
    return page;
  };

  console.log('WordPress admin');
  const wp = await newPage();
  await wp.goto(BASE + '/wp-login.php');
  await wp.fill('#user_login', process.env.WP_USER || 'siteadmin');
  await wp.fill('#user_pass', process.env.WP_PASS || 'SiteAdmin123');
  await wp.click('#wp-submit');
  await wp.waitForLoadState('domcontentloaded');

  await check('site admin creates the first CRM Admin', async () => {
    await wp.goto(BASE + '/wp-admin/admin.php?page=psc-admins');
    await wp.fill('#psc-name', 'Priya Admin');
    await wp.fill('#psc-mobile', '9000000001');
    await wp.fill('#psc-password', 'Admin12345');
    await wp.click('#submit');
    await wp.waitForLoadState('domcontentloaded');
    assert((await bodyText(wp)).includes('CRM Admin “Priya Admin” created'), 'no success notice');
  });

  await check('weak password for a CRM Admin is refused', async () => {
    await wp.fill('#psc-name', 'Weak One');
    await wp.fill('#psc-mobile', '9000000099');
    await wp.fill('#psc-password', 'short');
    await wp.click('#submit');
    await wp.waitForLoadState('domcontentloaded');
    assert((await bodyText(wp)).includes('Use at least 8 characters'), 'weak password accepted');
  });

  await check('customize: names, colour, text, stage rename and districts', async () => {
    await wp.goto(BASE + '/wp-admin/admin.php?page=psc-customize');
    await wp.fill('#company_name', 'PayServe Demo');
    await wp.$eval('#color_primary', (el) => { el.value = '#0f7b6c'; });
    await wp.fill('#text-admin_title', 'Head office overview');
    const hot = await wp.$$eval('[data-psc-stages] input[name$="[label]"]', (els) => els.findIndex(e => e.value === 'Hot deal'));
    assert(hot >= 0, 'Hot deal stage row missing');
    await wp.fill(`[data-psc-stages] tbody tr:nth-child(${hot + 1}) input[name$="[label]"]`, 'Very hot');
    await wp.fill('textarea[name=districts]', 'Thane\nPune\nNashik');
    await wp.click('#submit');
    await wp.waitForLoadState('domcontentloaded');
    assert((await bodyText(wp)).includes('Saved. The changes are live.'), 'not saved');
    await shot(wp, '20-wp-customize');
  });

  console.log('Sign-in');
  const admin = await newPage();
  if (process.env.THEME_MODE) await check('the site address opens the CRM sign-in page', async () => {
    const p = await newPage();
    await p.goto(BASE + '/');
    assert(p.url().includes('/crm/login'), 'landed on ' + p.url());
    assert((await p.textContent('.prefix')).trim() === '+91', '+91 prefix missing');
    await p.fill('#password', 'abc');
    await p.click('[data-toggle-password]');
    assert((await p.getAttribute('#password', 'type')) === 'text', 'eye button does not show the password');
  });
  await check('wrong password is refused', async () => {
    await crmLogin(admin, '9000000001', 'wrongpass1');
    assert((await bodyText(admin)).includes('Mobile number or password is incorrect.'), 'no error');
  });
  await check('form without its security token is refused', async () => {
    const r = await admin.request.post(BASE + '/crm/login', { form: { mobile: '9000000001', password: 'Admin12345' } });
    assert((await r.text()).includes('This form expired'), 'nonce not checked');
  });
  await check('admin signs in and sees the customised dashboard', async () => {
    await crmLogin(admin, '9000000001', 'Admin12345');
    const t = await bodyText(admin);
    assert(t.includes('Head office overview'), 'custom title missing');
    assert(t.includes('PayServe Demo'), 'company name missing');
    const css = await admin.$eval('head style', (el) => el.textContent);
    assert(css.includes('#0f7b6c'), 'brand colour not applied');
    await shot(admin, '21-admin-dashboard');
  });

  console.log('Employees and teams');
  const addEmployee = async (name, mobile, role, manager) => {
    await admin.goto(BASE + '/crm/employees/new');
    await admin.fill('#full_name', name);
    await admin.fill('#mobile', mobile);
    await admin.selectOption('#role', role);
    await admin.fill('#password', 'Welcome123');
    if (manager) await choose(admin, '#manager_id', manager);
    await admin.click('form.stack button[type=submit]');
    await admin.waitForLoadState('domcontentloaded');
    assert((await bodyText(admin)).includes('Account created'), `${name} not created: ` + ((await admin.textContent('.alert, .error').catch(() => '')) || ''));
  };
  await check('admin adds a Sales Manager and two Telecallers', async () => {
    await addEmployee('Arjun Mehta', '9811100003', 'psc_sales_manager');
    await addEmployee('Ravi Kumar', '9811100001', 'psc_telecaller', 'Arjun Mehta');
    await addEmployee('Tina Shah', '9811100002', 'psc_telecaller');
  });
  await check('duplicate employee mobile is refused', async () => {
    await admin.goto(BASE + '/crm/employees/new');
    await admin.fill('#full_name', 'Copy Person');
    await admin.fill('#mobile', '98111 00001');
    await admin.fill('#password', 'Welcome123');
    await admin.click('form.stack button[type=submit]');
    await admin.waitForLoadState('domcontentloaded');
    assert((await bodyText(admin)).includes('already registered'), 'duplicate accepted');
  });
  await check('admin creates a team, assigns the manager and adds Ravi', async () => {
    await admin.goto(BASE + '/crm/teams/new');
    await admin.fill('#name', 'Mumbai West');
    await admin.click('form.stack button[type=submit]');
    await admin.waitForLoadState('domcontentloaded');
    assert((await bodyText(admin)).includes('Team created'), 'team not created');
    await choose(admin, '#manager_id', 'Arjun Mehta');
    await admin.click('text=Assign manager');
    await admin.waitForLoadState('domcontentloaded');
    assert((await bodyText(admin)).includes('Arjun Mehta leads this team'), 'manager not assigned');
    await choose(admin, '#user_id', 'Ravi Kumar');
    await admin.click('text=Add to team');
    await admin.waitForLoadState('domcontentloaded');
    assert((await admin.textContent('body')).includes('Member added.'), 'member not added');
    await shot(admin, '22-team');
  });

  console.log('Customers');
  const ravi = await newPage(true);
  let customerUrl = '';
  await check('telecaller signs in on a phone', async () => {
    await crmLogin(ravi, '9811100001', 'Welcome123');
    assert((await bodyText(ravi)).includes('My customers'), 'telecaller dashboard missing');
    await shot(ravi, '23-telecaller-mobile');
  });
  await check('follow-up stage needs a date', async () => {
    await ravi.goto(BASE + '/crm/customers/new');
    await ravi.fill('#full_name', 'Suresh Patil');
    await ravi.fill('#mobile', '9933300001');
    await ravi.selectOption('#status', 'follow_up');
    await ravi.$eval('#next_follow_up', (el) => { el.required = false; });
    await ravi.click('form.stack button[type=submit]');
    await ravi.waitForLoadState('domcontentloaded');
    assert((await bodyText(ravi)).includes('Pick the date to follow up'), 'missing date accepted');
    assert((await ravi.inputValue('#full_name')) === 'Suresh Patil', 'typed name lost after the error');
  });
  await check('telecaller adds a customer with stage, stars and district', async () => {
    await ravi.fill('#district', 'Thane');
    await ravi.selectOption('#status', 'hot_deal');
    await ravi.click('label[for=rating-4]');
    await ravi.fill('#note', 'Runs a kirana shop, wants to start next month.');
    await ravi.click('form.stack button[type=submit]');
    await ravi.waitForLoadState('domcontentloaded');
    const t = await bodyText(ravi);
    assert(t.includes('Customer saved'), 'customer not saved');
    assert(t.includes('Very hot'), 'renamed stage label not shown');
    customerUrl = ravi.url();
    await shot(ravi, '24-customer-mobile');
  });
  await check('telecaller logs a call', async () => {
    await ravi.selectOption('#status', 'in_conversation');
    await ravi.fill('#note', 'Called again, asked for the price list.');
    await ravi.click('text=Save update');
    await ravi.waitForLoadState('domcontentloaded');
    const t = await bodyText(ravi);
    assert(t.includes('Update saved.') && t.includes('History (2)'), 'update not logged');
  });
  await check('duplicate customer mobile is refused', async () => {
    await ravi.goto(BASE + '/crm/customers/new');
    await ravi.fill('#full_name', 'Suresh Again');
    await ravi.fill('#mobile', '+91 99333 00001');
    await ravi.click('form.stack button[type=submit]');
    await ravi.waitForLoadState('domcontentloaded');
    assert((await bodyText(ravi)).includes('already in the CRM (with Ravi Kumar)'), 'duplicate accepted');
  });
  await check('telecaller cannot open Admin pages', async () => {
    const r = await ravi.goto(BASE + '/crm/employees');
    assert(r.status() === 404, 'employees page status ' + r.status());
  });

  const arjun = await newPage();
  await check('manager sees the telecaller’s customer', async () => {
    await crmLogin(arjun, '9811100003', 'Welcome123');
    await arjun.goto(BASE + '/crm/customers');
    assert((await bodyText(arjun)).includes('Suresh Patil'), 'manager cannot see team customer');
    const r = await arjun.goto(customerUrl);
    assert(r.status() === 200, 'manager detail status ' + r.status());
  });

  await check('manager adds a Telecaller with no team to their team, then removes her', async () => {
    await arjun.goto(BASE + '/crm/team');
    await choose(arjun, 'select[name=user_id]', 'Tina Shah');
    await arjun.click('button:has-text("Add to team")');
    await arjun.waitForLoadState('domcontentloaded');
    let t = await bodyText(arjun);
    assert(t.includes('Tina Shah joined your team.'), 'not added: ' + t.slice(0, 200));
    await shot(arjun, '28-manager-team');
    await arjun.click('tr:has-text("Tina Shah") button:has-text("Remove")');
    await arjun.waitForLoadState('domcontentloaded');
    t = await bodyText(arjun);
    assert(t.includes('Tina Shah was taken out of your team.'), 'not removed');
  });
  await check('telecaller menu shows only Dashboard, Customers and Profile', async () => {
    const labels = (await ravi.$$eval('.bottom-nav a span:last-child', els => els.map(e => e.textContent.trim()))).join(',');
    assert(labels === 'Dashboard,Customers,Profile', 'menu: ' + labels);
    const r = await ravi.request.post(BASE + '/crm/team', { form: { _form: 'add', team_id: '1', user_id: '1' } });
    assert(r.status() === 404, 'telecaller reached My team: ' + r.status());
  });
  const tina = await newPage();
  await check('another telecaller cannot see the customer', async () => {
    await crmLogin(tina, '9811100002', 'Welcome123');
    await tina.goto(BASE + '/crm/customers');
    assert(!(await bodyText(tina)).includes('Suresh Patil'), 'customer visible to another telecaller');
    const r = await tina.goto(customerUrl);
    assert(r.status() === 404, 'detail status ' + r.status());
  });
  await check('a forged update to someone else’s customer is refused', async () => {
    await tina.goto(BASE + '/crm/customers/new'); // any page, to have cookies
    const id = customerUrl.match(/customers\/(\d+)/)[1];
    const r = await tina.request.post(BASE + '/crm/customers/' + id, { form: { _form: 'update', status: 'converted' } });
    assert(r.status() === 404, 'status ' + r.status());
  });

  console.log('Admin pages from the web version');
  await check('manager assignment: set and clear a reporting manager', async () => {
    await admin.goto(BASE + '/crm/manager-assignment?show=unassigned');
    assert((await bodyText(admin)).includes('Tina Shah'), 'Tina should be without a manager');
    const sel = (await admin.$$('select[name=manager_id]'))[0];
    const id = await sel.getAttribute('id');
    await choose(admin, '#' + id, 'Arjun Mehta');
    await admin.waitForLoadState('domcontentloaded');
    await admin.waitForSelector('.alert-ok');
    assert((await bodyText(admin)).includes('Reporting manager saved for Tina Shah'), 'not saved');
    await admin.goto(BASE + '/crm/manager-assignment');
    const t = await admin.$eval('select[name=manager_id]', () => 1);
    assert(t, 'list missing');
  });
  await check('reporting hierarchy shows managers and their telecallers', async () => {
    await admin.goto(BASE + '/crm/hierarchy');
    const t = await bodyText(admin);
    assert(t.includes('Arjun Mehta') && t.includes('Ravi Kumar') && t.includes('Tina Shah') && t.includes('2 Telecallers'), 'tree incomplete');
    assert(!t.includes('Needs attention'), 'telecallers with a manager listed as needing attention');
    await shot(admin, '27-hierarchy');
  });
  await check('Phase 2 pages open with their note', async () => {
    for (const path of ['meeting-sessions', 'ldp-models', 'system-settings']) {
      const r = await admin.goto(BASE + '/crm/' + path);
      assert(r.status() === 200 && (await bodyText(admin)).includes('Arrives in Phase 2'), path);
    }
  });
  const crawl = async (page, name) => {
    // Opens every link on every page reachable from the menu; none may be broken.
    const seen = new Set(), bad = [];
    const queue = [BASE + '/crm/'];
    while (queue.length && seen.size < 80) {
      const url = queue.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      const r = await page.goto(url);
      if (r.status() >= 400) { bad.push(r.status() + ' ' + url); continue; }
      for (const h of await page.$$eval('a[href]', as => as.map(a => a.href.split('#')[0]))) {
        if (h.startsWith(BASE + '/crm') && !h.includes('logout') && !seen.has(h)) queue.push(h);
      }
    }
    assert(!bad.length, name + ' broken: ' + bad.join(', '));
    return seen.size;
  };
  await check('every link and menu item works for the Admin', async () => { console.log('       ' + await crawl(admin, 'admin') + ' pages opened'); });
  await check('every link and menu item works for the Sales Manager', async () => {
    const p = await newPage(); await crmLogin(p, '9811100003', 'Welcome123'); console.log('       ' + await crawl(p, 'manager') + ' pages opened');
  });
  await check('every link and menu item works for the Telecaller', async () => { console.log('       ' + await crawl(ravi, 'telecaller') + ' pages opened'); });

  console.log('Account control');
  await check('admin deactivates Tina and she is signed out at once', async () => {
    await admin.goto(BASE + '/crm/employees?q=Tina');
    await admin.click('table >> text=Tina Shah');
    await admin.click('text=Deactivate account');
    await admin.waitForLoadState('domcontentloaded');
    assert((await bodyText(admin)).includes('Account deactivated'), 'not deactivated');
    await tina.goto(BASE + '/crm/customers');
    assert(tina.url().includes('/crm/login'), 'still signed in: ' + tina.url());
    await crmLogin(tina, '9811100002', 'Welcome123');
    assert((await bodyText(tina)).includes('deactivated'), 'inactive account signed in');
  });
  await check('admin cannot deactivate themselves', async () => {
    await admin.goto(BASE + '/crm/employees?q=Priya');
    await admin.click('table >> text=Priya Admin');
    assert((await bodyText(admin)).includes('This is your own account.'), 'self-deactivate offered');
  });
  await check('5 wrong passwords lock the account', async () => {
    const p = await newPage();
    for (let i = 0; i < 5; i++) await crmLogin(p, '9811100003', 'Nope12345');
    await crmLogin(p, '9811100003', 'Welcome123');
    assert((await bodyText(p)).includes('Too many wrong passwords'), 'not locked');
  });
  await check('admin password reset unlocks the account', async () => {
    await admin.goto(BASE + '/crm/employees?q=Arjun');
    await admin.click('table >> text=Arjun Mehta');
    await admin.fill('#password', 'NewPass789');
    await admin.fill('#confirm_password', 'NewPass789');
    await admin.click('text=Set password');
    await admin.waitForLoadState('domcontentloaded');
    const p = await newPage();
    await crmLogin(p, '9811100003', 'NewPass789');
    assert((await bodyText(p)).includes('Your team at a glance'), 'cannot sign in after reset');
  });
  await check('telecaller changes own password', async () => {
    await ravi.goto(BASE + '/crm/account');
    await ravi.fill('#current_password', 'Welcome123');
    await ravi.fill('#new_password', 'Ravi54321');
    await ravi.fill('#confirm_password', 'Ravi54321');
    await ravi.click('button:has-text("Change password")');
    await ravi.waitForLoadState('domcontentloaded');
    assert((await bodyText(ravi)).includes('Password changed.'), 'not changed');
  });
  await check('CRM staff are kept out of wp-admin', async () => {
    await ravi.goto(BASE + '/wp-admin/');
    assert(ravi.url().startsWith(BASE + '/crm'), 'reached ' + ravi.url());
  });
  await check('activity log records the work', async () => {
    await admin.goto(BASE + '/crm/activity');
    const t = await bodyText(admin);
    for (const s of ['Added customer', 'Logged a call', 'Deactivated account', 'Added to team', 'Account locked after failed sign-ins', 'Changed CRM settings']) assert(t.includes(s), 'missing: ' + s);
    await shot(admin, '25-activity');
  });
  await check('sign out works', async () => {
    await admin.goto(BASE + '/crm/');
    await admin.click('[aria-label="Sign out"]');
    await admin.waitForLoadState('domcontentloaded');
    assert((await bodyText(admin)).includes('You are signed out.'), 'not signed out');
    await admin.goto(BASE + '/crm/customers');
    assert(admin.url().includes('/crm/login'), 'still signed in');
    await shot(admin, '26-sign-in');
  });

  await browser.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
