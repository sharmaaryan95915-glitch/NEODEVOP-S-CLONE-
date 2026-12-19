#!/usr/bin/env node
// Creates an Admin account. Use it once to bootstrap the first Admin; after
// that, Admins create every other account from the CRM. (On Render you can
// instead set BOOTSTRAP_ADMIN_NAME / _MOBILE / _PASSWORD: the app then creates
// the first Admin itself on start-up, only while no Admin exists.)
//
//   DATABASE_URL="postgres://..." node scripts/create-admin.mjs "Full Name" <10-digit-mobile>
//   (or: npm run create-admin -- "Full Name" <10-digit-mobile>, which reads .env.local)
//
// The password is read from ADMIN_PASSWORD or asked for interactively.
// Only a scrypt hash of it is stored, never the password itself.
import pg from "pg";
import { readFile } from "node:fs/promises";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, exit } from "node:process";

const scrypt = promisify(scryptCb);
const [fullName, rawMobile] = process.argv.slice(2);
const url = process.env.DATABASE_URL;

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  exit(1);
}

if (!fullName || !rawMobile) fail('Usage: node scripts/create-admin.mjs "Full Name" <10-digit-mobile>');
if (!url) fail("Set DATABASE_URL (see .env.example).");

let mobile = rawMobile.replace(/\D/g, "");
if (mobile.length === 12 && mobile.startsWith("91")) mobile = mobile.slice(2);
if (!/^[6-9]\d{9}$/.test(mobile)) fail("Mobile must be a 10-digit Indian number.");

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: stdin, output: stdout });
  password = await rl.question("Password for this Admin (8-72 chars, letters and numbers): ");
  rl.close();
}
if (!password || password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  fail("Password must be 8-72 characters and include a letter and a number.");
}

const salt = randomBytes(16);
const hash = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const passwordHash = `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;

// Same rules as src/lib/db/client.ts: TLS for real hosts, Neon direct (not pooler) address
const u = new URL(url);
if (u.hostname.endsWith(".neon.tech")) u.hostname = u.hostname.replace("-pooler.", ".");
u.searchParams.delete("sslmode");
u.searchParams.delete("channel_binding");
const host = u.hostname;
const client = new pg.Client({
  connectionString: u.toString(),
  ssl: host.includes(".") && host !== "127.0.0.1" ? { rejectUnauthorized: host.endsWith(".neon.tech") } : undefined,
});
try {
  await client.connect();
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  await client.query("set search_path = ldp_crm");
  await client.query("begin");
  const exists = await client.query("select 1 from profiles where mobile = $1", [mobile]);
  if (exists.rowCount) fail("An employee with this mobile number already exists.");
  const { rows } = await client.query(
    "insert into profiles (full_name, mobile, role, password_hash) values ($1, $2, 'admin', $3) returning id",
    [fullName.trim().replace(/\s+/g, " "), mobile, passwordHash],
  );
  await client.query(
    "insert into audit_logs (actor_id, action, entity_type, entity_id, details) values (null, 'employee.created', 'profile', $1, $2)",
    [rows[0].id, { full_name: fullName.trim(), mobile, role: "admin", via: "create-admin script" }],
  );
  await client.query("commit");
  console.log(`\n✔ Admin ${fullName} created. Sign in with mobile ${mobile}.\n`);
} catch (e) {
  fail(`Could not create the Admin: ${e.message}`);
} finally {
  await client.end();
}
