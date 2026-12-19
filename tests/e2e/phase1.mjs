// End-to-end check of the Phase 1 completion criteria, driven in a real browser.
// Needs: local Supabase running with a fresh database, the app on BASE_URL, and
// an Admin created with:  ADMIN_PASSWORD=Admin12345 npm run create-admin -- "Priya Admin" 9876543210
//
//   node tests/e2e/phase1.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { createClient } from "@supabase/supabase-js";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOT_DIR ?? "tests/e2e/screenshots";
const ADMIN = { mobile: "9876543210", password: "Admin12345" };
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
  await login(admin.page, { mobile: "+91 98765 43210", password: ADMIN.password });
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

console.log("\n10. Database security through the public API (as the Telecaller)");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const domain = process.env.AUTH_EMAIL_DOMAIN || "staff.payandserve.internal";
const api = createClient(url, anonKey, { auth: { persistSession: false } });
await check("public sign-up is disabled", async () => {
  const { error } = await createClient(url, anonKey, { auth: { persistSession: false } }).auth.signUp({ email: "intruder@example.com", password: "Intruder123" });
  assert(error, "signup should fail");
});
await api.auth.signInWithPassword({ email: `m${TELE.mobile}@${domain}`, password: TELE.password });
await check("telecaller API token reads only their own profile", async () => {
  const { data } = await api.from("profiles").select("id");
  assert(data.length === 1, `saw ${data.length} profiles`);
});
await check("telecaller cannot promote themselves to Admin", async () => {
  const { data: me } = await api.from("profiles").select("id").single();
  const { error } = await api.from("profiles").update({ role: "admin" }).eq("id", me.id);
  assert(error, "direct update must be refused");
  const { error: rpcError } = await api.rpc("admin_update_employee", { p_id: me.id, p_full_name: "x y", p_mobile: TELE.mobile, p_role: "admin" });
  assert(rpcError, "admin function must be refused");
});
await check("telecaller cannot read the audit log", async () => {
  const { data } = await api.from("audit_logs").select("id");
  assert((data ?? []).length === 0, "audit log should be empty for telecaller");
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
await check("deactivated Telecaller's API token loses access", async () => {
  const { data } = await api.from("teams").select("id");
  assert((data ?? []).length === 0, "should see no teams");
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
  for (const label of ["Added employee", "Created team", "Transferred team", "Deactivated account", "Reset password"]) {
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
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
