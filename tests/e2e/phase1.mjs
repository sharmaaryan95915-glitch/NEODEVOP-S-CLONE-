// End-to-end check of the Phase 1 completion criteria, driven in a real browser.
// Needs: PostgreSQL (DATABASE_URL) with an empty ldp_crm schema, the app on BASE_URL, and
// an Admin created with:  ADMIN_PASSWORD=Admin12345 npm run create-admin -- "Priya Admin" 9000000001  (a test-only number)
//
//   npm run test:e2e
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import pg from "pg";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOT_DIR ?? "tests/e2e/screenshots";
const ADMIN = { mobile: "9000000001", password: "Admin12345" };
const MANAGER = { name: "Rohit Verma", mobile: "9811100001", password: "Manager123" };
const MANAGER2 = { name: "Sneha Iyer", mobile: "9811100002", password: "Manager456" };
const TELE = { name: "Kavya Nair", mobile: "9822200001", password: "Caller1234" };
const TELE2 = { name: "Imran Khan", mobile: "9822200002", password: "Caller5678" };

mkdirSync(SHOTS, { recursive: true });
let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✖ ${name}\n    ${String(e.message).split("\n")[0]}`);
  }
}
const see = (page, text) => page.locator("main, body >> nth=0", { hasText: text }).first().waitFor();
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const browser = await chromium.launch();

async function session(viewport = { width: 1366, height: 860 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  ctx.setDefaultTimeout(10_000);
  return { ctx, page: await ctx.newPage() };
}

async function login(page, { mobile, password }) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="mobile"]', mobile);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
}

async function createEmployee(page, { name, mobile, password }, role, teamLabel) {
  await page.goto(`${BASE}/admin/employees/new`);
  await page.fill('input[name="full_name"]', name);
  await page.fill('input[name="mobile"]', mobile);
  await page.selectOption('select[name="role"]', role);
  if (teamLabel) await page.selectOption('select[name="team_id"]', { label: teamLabel });
  await page.fill('input[name="password"]', password);
  await page.click('button:has-text("Create employee")');
  await page.waitForURL(/\/admin\/employees\/[0-9a-f-]{36}\?created=1/);
}

console.log("\nAuthentication");
const admin = await session();
await check("signed-out visitor is sent to the login page", async () => {
  await admin.page.goto(`${BASE}/admin/employees`);
  assert(admin.page.url().endsWith("/login"), `landed on ${admin.page.url()}`);
  await admin.page.screenshot({ path: `${SHOTS}/01-login-desktop.png` });
});
await check("wrong password is rejected with a clear message", async () => {
  await login(admin.page, { mobile: ADMIN.mobile, password: "wrong-pass-1" });
  await admin.page.getByText("Mobile number or password is incorrect.").waitFor();
});
await check("1. Admin can log in (mobile typed with +91 and spaces)", async () => {
  await login(admin.page, { mobile: "+91 90000 00001", password: ADMIN.password });
  await admin.page.waitForURL(`${BASE}/admin`);
  await admin.page.getByText("Organisation overview").waitFor();
});

console.log("\nEmployee & team management");
await check("4. Admin creates Sales Manager accounts", async () => {
  await createEmployee(admin.page, MANAGER, "sales_manager");
  await createEmployee(admin.page, MANAGER2, "sales_manager");
});
await check("duplicate mobile is refused", async () => {
  await admin.page.goto(`${BASE}/admin/employees/new`);
  await admin.page.fill('input[name="full_name"]', "Copy Cat");
  await admin.page.fill('input[name="mobile"]', MANAGER.mobile);
  await admin.page.fill('input[name="password"]', "Abcdef123");
  await admin.page.click('button:has-text("Create employee")');
  await admin.page.getByText("This mobile number is already registered.").waitFor();
});
await check("6. Admin creates a team with a Sales Manager", async () => {
  await admin.page.goto(`${BASE}/admin/teams/new`);
  await admin.page.fill('input[name="name"]', "Mumbai West");
  await admin.page.fill('textarea[name="description"]', "Retail partners in Andheri, Bandra and Borivali");
  await admin.page.selectOption('select[name="manager_id"]', { label: MANAGER.name });
  await admin.page.click('button:has-text("Create team")');
  await admin.page.waitForURL(/\/admin\/teams\/[0-9a-f-]{36}\?created=1/);
  await admin.page.goto(`${BASE}/admin/teams/new`);
  await admin.page.fill('input[name="name"]', "Pune Central");
  await admin.page.selectOption('select[name="manager_id"]', { label: MANAGER2.name });
  await admin.page.click('button:has-text("Create team")');
  await admin.page.waitForURL(/\/admin\/teams\/[0-9a-f-]{36}/);
});
await check("7. Admin creates a Telecaller straight into a team", async () => {
  await createEmployee(admin.page, TELE, "telecaller", `Mumbai West (${MANAGER.name})`);
  const team = await admin.page.locator('select[name="team_id"] option:checked').innerText();
  const mgr = await admin.page.locator('select[name="manager_id"] option:checked').innerText();
  assert(team.startsWith("Mumbai West") && mgr === MANAGER.name, `team=${team} manager=${mgr}`);
});
await check("7. Admin adds a Telecaller to a team from the team page", async () => {
  await createEmployee(admin.page, TELE2, "telecaller");
  await admin.page.goto(`${BASE}/admin/teams`);
  await admin.page.click("text=Mumbai West");
  await admin.page.click('button:has-text("Add Telecallers")');
  await admin.page.locator("dialog[open] label", { hasText: TELE2.name }).click();
  await admin.page.click('dialog[open] button:has-text("Add to team")');
  await admin.page.getByText("1 Telecaller added to the team.").waitFor();
  await admin.page.getByText("Members (2)").waitFor();
  await admin.page.screenshot({ path: `${SHOTS}/04-team-detail.png`, fullPage: true });
});
await check("8. Reporting hierarchy shows both Telecallers under their manager", async () => {
  await admin.page.goto(`${BASE}/admin/hierarchy`);
  const card = admin.page.locator("section", { hasText: MANAGER.name }).filter({ hasText: "2 Telecallers" });
  await card.getByText(TELE.name).waitFor();
  await card.getByText(TELE2.name).waitFor();
  await admin.page.screenshot({ path: `${SHOTS}/05-hierarchy.png`, fullPage: true });
});
await check("search and role filter work", async () => {
  await admin.page.goto(`${BASE}/admin/employees?q=kavya`);
  assert((await admin.page.locator("table tbody tr").count()) === 1, "search should find 1");
  await admin.page.goto(`${BASE}/admin/employees?role=sales_manager`);
  assert((await admin.page.locator("table tbody tr").count()) === 2, "role filter should find 2 managers");
  await admin.page.goto(`${BASE}/admin/employees`);
  await admin.page.screenshot({ path: `${SHOTS}/03-employees.png`, fullPage: true });
});
await check("5. Admin edits an employee's details", async () => {
  await admin.page.goto(`${BASE}/admin/employees?q=Imran`);
  await admin.page.click(`table >> text=${TELE2.name}`);
  await admin.page.fill('input[name="full_name"]', "Imran A. Khan");
  await admin.page.click('button:has-text("Save changes")');
  await admin.page.getByText("Employee details saved.").waitFor();
  TELE2.name = "Imran A. Khan";
});
await check("transfer keeps history and moves the reporting line", async () => {
  await admin.page.selectOption('select[name="team_id"]', { label: `Pune Central (${MANAGER2.name})` });
  await admin.page.click('form:has(select[name="team_id"]) button:has-text("Save")');
  await admin.page.getByText("Team updated.").waitFor();
  await admin.page.reload();
  await admin.page.getByText("Assignment history").waitFor();
  await admin.page.locator("ol li", { hasText: "Mumbai West" }).waitFor();
  assert((await admin.page.locator('select[name="manager_id"]').inputValue()) !== "", "manager should be set");
  await admin.page.screenshot({ path: `${SHOTS}/06-employee-detail.png`, fullPage: true });
});
await check("admin dashboard reflects real data", async () => {
  await admin.page.goto(`${BASE}/admin`);
  await admin.page.getByText("Mumbai West").waitFor();
  await admin.page.screenshot({ path: `${SHOTS}/02-admin-dashboard.png`, fullPage: true });
});

console.log("\nSales Manager");
const mgr = await session();
await check("2. Manager can log in and lands on the manager dashboard", async () => {
  await login(mgr.page, MANAGER);
  await mgr.page.waitForURL(`${BASE}/manager`);
  await mgr.page.getByText("Your team at a glance").waitFor();
});
await check("9. Manager sees only own team members", async () => {
  await mgr.page.goto(`${BASE}/manager/team`);
  await mgr.page.getByText(TELE.name).first().waitFor();
  assert(!(await mgr.page.getByText("Imran").count()), "transferred telecaller must not be visible");
  assert(!(await mgr.page.getByText(MANAGER2.name).count()), "other manager must not be visible");
  await mgr.page.screenshot({ path: `${SHOTS}/07-manager-team.png`, fullPage: true });
});
await check("9. Manager is kept out of Admin pages", async () => {
  await mgr.page.goto(`${BASE}/admin/employees`);
  assert(mgr.page.url() === `${BASE}/manager`, `landed on ${mgr.page.url()}`);
});

console.log("\nTelecaller");
const tc = await session({ width: 412, height: 915 }); // typical Android phone
await check("3. Telecaller can log in on a phone-sized screen", async () => {
  await tc.page.goto(`${BASE}/login`);
  await tc.page.screenshot({ path: `${SHOTS}/08-login-mobile.png` });
  await login(tc.page, TELE);
  await tc.page.waitForURL(`${BASE}/telecaller`);
});
await check("Telecaller sees reporting manager and team", async () => {
  await tc.page.getByText(MANAGER.name).first().waitFor();
  await tc.page.getByText("Mumbai West").waitFor();
  await tc.page.screenshot({ path: `${SHOTS}/09-telecaller-mobile.png`, fullPage: true });
});
await check("9. Telecaller is kept out of Admin and Manager pages", async () => {
  await tc.page.goto(`${BASE}/admin`);
  assert(tc.page.url() === `${BASE}/telecaller`, `admin → ${tc.page.url()}`);
  await tc.page.goto(`${BASE}/manager/team`);
  assert(tc.page.url() === `${BASE}/telecaller`, `manager → ${tc.page.url()}`);
});
await check("Telecaller changes own password", async () => {
  await tc.page.goto(`${BASE}/account`);
  await tc.page.fill('input[name="current"]', TELE.password);
  await tc.page.fill('input[name="password"]', "NewCaller99");
  await tc.page.fill('input[name="confirm"]', "NewCaller99");
  await tc.page.click('button:has-text("Change password")');
  await tc.page.getByText("Password changed.").waitFor();
  TELE.password = "NewCaller99";
  await tc.page.screenshot({ path: `${SHOTS}/10-account-mobile.png`, fullPage: true });
});
await check("mobile drawer menu opens and signs out", async () => {
  await tc.page.click('button[aria-label="Open menu"]');
  await tc.page.locator('div[aria-hidden="false"] button:has-text("Sign out")').click();
  await tc.page.waitForURL(`${BASE}/login`);
});

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, options: "-c search_path=ldp_crm" });
const q = async (text, params) => (await db.query(text, params)).rows;
console.log("\nCustomers");
const CUSTOMER = { name: "Suresh Patil", mobile: "9933300001" };
let customerUrl = "";
const tcc = await session({ width: 412, height: 915 });
await login(tcc.page, TELE);
await tcc.page.waitForURL(`${BASE}/telecaller`);
await check("Telecaller adds a customer with stage, stars and a note", async () => {
  await tcc.page.goto(`${BASE}/customers/new`);
  await tcc.page.fill('input[name="full_name"]', CUSTOMER.name);
  await tcc.page.fill('input[name="mobile"]', CUSTOMER.mobile);
  await tcc.page.fill('input[name="district"]', "Thane");
  await tcc.page.fill('textarea[name="address"]', "Shop 4, Station Road, Kalyan West");
  await tcc.page.selectOption('select[name="status"]', "hot_deal");
  await tcc.page.click('button[aria-label="4 stars"]');
  await tcc.page.fill('textarea[name="note"]', "Runs 3 shops, wants the retail plan.");
  await tcc.page.screenshot({ path: `${SHOTS}/13-add-customer-mobile.png`, fullPage: true });
  await tcc.page.click('button:has-text("Save customer")');
  await tcc.page.waitForURL(/\/customers\/[0-9a-f-]{36}\?created=1/);
  customerUrl = tcc.page.url().split("?")[0];
  await see(tcc.page, "Hot deal");
  const [row] = await q("select status, rating, district from customers where mobile = $1", [CUSTOMER.mobile]);
  assert(row?.status === "hot_deal" && row.rating === 4 && row.district === "Thane", JSON.stringify(row));
});
await check("follow-up needs a date, then the update is saved to the history", async () => {
  await tcc.page.selectOption('select[name="status"]', "follow_up");
  await tcc.page.fill('textarea[name="note"]', "Call back after Diwali stock count.");
  await tcc.page.click('button:has-text("Save update")');
  await see(tcc.page, "Pick the date to follow up.");
  const d = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  await tcc.page.fill('input[name="next_follow_up"]', d);
  await tcc.page.click('button:has-text("Save update")');
  await see(tcc.page, "Update saved.");
  await tcc.page.reload();
  await see(tcc.page, "Call back after Diwali stock count.");
  const [row] = await q("select status, rating, to_char(next_follow_up,'YYYY-MM-DD') as d from customers where mobile = $1", [CUSTOMER.mobile]);
  assert(row.status === "follow_up" && row.rating === 4 && row.d === d, JSON.stringify(row));
  assert((await q("select 1 from customer_updates u join customers c on c.id = u.customer_id where c.mobile = $1", [CUSTOMER.mobile])).length === 2, "two history rows");
  await tcc.page.screenshot({ path: `${SHOTS}/14-customer-mobile.png`, fullPage: true });
});
await check("Telecaller dashboard and list show the customer", async () => {
  await tcc.page.goto(`${BASE}/telecaller`);
  await see(tcc.page, "My customers");
  await tcc.page.screenshot({ path: `${SHOTS}/09-telecaller-mobile.png`, fullPage: true });
  await tcc.page.goto(`${BASE}/customers`);
  await tcc.page.getByText(CUSTOMER.name).first().waitFor();
  await tcc.page.screenshot({ path: `${SHOTS}/15-customers-mobile.png`, fullPage: true });
  await tcc.ctx.close();
});
await check("the Telecaller's manager sees the customer; others do not", async () => {
  await mgr.page.goto(`${BASE}/customers`);
  await mgr.page.getByText(CUSTOMER.name).first().waitFor();
  await mgr.page.goto(`${BASE}/manager`);
  await see(mgr.page, "Team customers");
  for (const who of [TELE2, MANAGER2]) {
    const s = await session();
    await login(s.page, who);
    await s.page.waitForURL(/\/(telecaller|manager)$/);
    await s.page.goto(`${BASE}/customers`);
    await see(s.page, "Customers");
    assert(!(await s.page.getByText(CUSTOMER.name).count()), `${who.name} can see the customer in the list`);
    const res = await s.page.goto(customerUrl);
    assert(res.status() === 404, `${who.name} opened the customer page (${res.status()})`);
    await s.ctx.close();
  }
});
await check("Admin sees every customer, and a duplicate mobile is refused", async () => {
  await admin.page.goto(`${BASE}/customers`);
  await admin.page.getByText(CUSTOMER.name).first().waitFor();
  await admin.page.screenshot({ path: `${SHOTS}/16-customers-admin.png`, fullPage: true });
  await admin.page.goto(`${BASE}/customers/new`);
  await admin.page.fill('input[name="full_name"]', "Someone Else");
  await admin.page.fill('input[name="mobile"]', CUSTOMER.mobile);
  await admin.page.click('button:has-text("Save customer")');
  await see(admin.page, "already in the CRM");
});
await check("customer history cannot be edited or deleted in the database", async () => {
  const refused = async (sql) => { try { await q(sql); return false; } catch { return true; } };
  assert(await refused("delete from customer_updates"), "history deleted");
  assert(await refused("update customer_updates set note = 'x'"), "history edited");
});
await check("Admin adds a new manager from a team and assigns them", async () => {
  await admin.page.goto(`${BASE}/admin/teams/new`);
  await admin.page.fill('input[name="name"]', "Delhi North");
  await admin.page.click('button:has-text("Create team")');
  await admin.page.waitForURL(/\/admin\/teams\/[0-9a-f-]{36}/);
  const teamUrl = admin.page.url().split("?")[0];
  await see(admin.page, "Team manager");
  await admin.page.click('a:has-text("New manager")');
  await admin.page.waitForURL(/role=sales_manager/);
  assert((await admin.page.locator('select[name="role"]').inputValue()) === "sales_manager", "role preset");
  await admin.page.fill('input[name="full_name"]', "Arjun Mehta");
  await admin.page.fill('input[name="mobile"]', "9811100003");
  await admin.page.fill('input[name="password"]', "Manager789");
  await admin.page.click('button:has-text("Create employee")');
  await admin.page.waitForURL(/\/admin\/employees\/[0-9a-f-]{36}\?created=1/);
  await admin.page.goto(teamUrl);
  await admin.page.selectOption('select[name="manager_id"] >> nth=0', { label: "Arjun Mehta" });
  await admin.page.click('button:has-text("Assign manager")');
  await see(admin.page, "Manager assigned.");
  await admin.page.reload();
  await see(admin.page, "Arjun Mehta leads this team.");
  await admin.page.screenshot({ path: `${SHOTS}/17-team-manager.png`, fullPage: true });
});

console.log("\n10. Server-side security (no reliance on hidden buttons)");
await check("there is no public sign-up page", async () => {
  const s = await session();
  for (const path of ["/signup", "/register"]) {
    const res = await s.page.goto(`${BASE}${path}`);
    assert(res.status() === 404 || s.page.url().includes("/login"), `${path} should not exist`);
  }
  await s.ctx.close();
});
await check("passwords are stored only as scrypt hashes", async () => {
  const docs = await q("select password_hash from profiles");
  assert(docs.length >= 5, "expected the test accounts");
  for (const d of docs) assert(d.password_hash.startsWith("scrypt$") && !d.password_hash.includes(TELE.password), "plain password found");
  const sessions = await q("select token_hash from sessions");
  assert(sessions.length > 0 && sessions.every((x) => /^[0-9a-f]{64}$/.test(x.token_hash)), "session tokens must be stored hashed");
  let refused = false;
  try { await q("update profiles set password_hash = 'plain-text-1' where mobile = $1", [TELE.mobile]); } catch { refused = true; }
  assert(refused, "database must refuse a non-hashed password");
});
const tcApi = await session();
await login(tcApi.page, TELE);
await tcApi.page.waitForURL(`${BASE}/telecaller`);
await check("Telecaller session is refused on every Admin and Manager page", async () => {
  for (const path of ["/admin", "/admin/employees", "/admin/teams/new", "/admin/activity", "/manager"]) {
    await tcApi.page.goto(`${BASE}${path}`);
    assert(new URL(tcApi.page.url()).pathname === "/telecaller", `${path} was reachable`);
  }
});
await check("a forged session cookie is rejected", async () => {
  const s = await session();
  await s.ctx.addCookies([{ name: "ldp_session", value: "f".repeat(43), url: BASE }]);
  await s.page.goto(`${BASE}/admin`);
  assert(s.page.url().includes("/login"), "forged cookie must not sign in");
  await s.ctx.close();
});
await check("repeated wrong passwords lock the account", async () => {
  const s = await session();
  for (let i = 0; i < 5; i++) {
    await login(s.page, { mobile: TELE2.mobile, password: `Wrong${i}pass1` });
    await see(s.page, "incorrect");
  }
  await login(s.page, TELE2);
  await see(s.page, "Too many failed attempts");
  await q("update profiles set locked_until = null, failed_logins = 0 where mobile = $1", [TELE2.mobile]);
  await s.ctx.close();
});

await check("database itself refuses role-breaking changes", async () => {
  const [tc] = await q("select id from profiles where mobile = $1", [TELE.mobile]);
  const [mg] = await q("select id from profiles where mobile = $1", [MANAGER.mobile]);
  const refused = async (sql, params) => { try { await q(sql, params); return false; } catch { return true; } };
  assert(await refused("update teams set manager_id = $1", [tc.id]), "telecaller made a team manager");
  assert(await refused("update profiles set role = 'admin' where id = $1", [tc.id]), "telecaller in a team promoted");
  assert(await refused("delete from audit_logs"), "audit log deleted");
  assert(await refused("delete from team_memberships"), "history deleted");
  assert(await refused("update profiles set role = 'telecaller' where id = $1", [mg.id]), "team-leading manager demoted");
});

console.log("\nDeactivation & password reset");
await check("Admin deactivates a Telecaller", async () => {
  await admin.page.goto(`${BASE}/admin/employees?q=Kavya`);
  await admin.page.click(`table >> text=${TELE.name}`);
  await admin.page.click('button:has-text("Deactivate account")');
  await admin.page.click('dialog[open] button:has-text("Deactivate")');
  await see(admin.page, "Account deactivated.");
});
await check("deactivated Telecaller cannot sign in", async () => {
  const s = await session({ width: 412, height: 915 });
  await login(s.page, TELE);
  await s.page.getByText(/deactivated|incorrect/).first().waitFor();
  assert(s.page.url().includes("/login"), "should stay on login");
  await s.ctx.close();
});
await check("deactivation signs the Telecaller out of an open session", async () => {
  await tcApi.page.goto(`${BASE}/telecaller`);
  assert(tcApi.page.url().includes("/login"), "open session should end");
  await tcApi.ctx.close();
});
await check("Admin reactivates and resets the password; employee signs in with it", async () => {
  await admin.page.click('button:has-text("Activate account")');
  await admin.page.click('dialog[open] button:has-text("Activate")');
  await see(admin.page, "Account activated.");
  await admin.page.click('button:has-text("Reset password")');
  await admin.page.fill('dialog[open] input[name="password"]', "Reset2024x");
  await admin.page.fill('dialog[open] input[name="confirm"]', "Reset2024x");
  await admin.page.click('dialog[open] button:has-text("Set password")');
  await see(admin.page, "Password reset.");
  const s = await session();
  await login(s.page, { mobile: TELE.mobile, password: "Reset2024x" });
  await s.page.waitForURL(`${BASE}/telecaller`);
  await s.ctx.close();
});
await check("Admin cannot deactivate a manager who still leads a team", async () => {
  await admin.page.goto(`${BASE}/admin/employees?q=Rohit`);
  await admin.page.click(`table >> text=${MANAGER.name}`);
  await admin.page.click('button:has-text("Deactivate account")');
  await admin.page.click('dialog[open] button:has-text("Deactivate")');
  await see(admin.page, "still leads a team");
});
await check("every admin action appears in the activity log", async () => {
  await admin.page.goto(`${BASE}/admin/activity`);
  for (const label of ["Added employee", "Created team", "Transferred team", "Deactivated account", "Reset password", "Added customer"]) {
    await see(admin.page, label);
  }
});
await check("Admin mobile layout", async () => {
  const m = await session({ width: 412, height: 915 });
  await login(m.page, ADMIN);
  await m.page.waitForURL(`${BASE}/admin`);
  await m.page.screenshot({ path: `${SHOTS}/11-admin-mobile.png`, fullPage: true });
  await m.page.goto(`${BASE}/admin/employees`);
  await m.page.screenshot({ path: `${SHOTS}/12-employees-mobile.png`, fullPage: true });
  await m.ctx.close();
});

await browser.close();
await db.end();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
