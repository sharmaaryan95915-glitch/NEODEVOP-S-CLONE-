#!/usr/bin/env node
// Creates an Admin account. Use it once to bootstrap the first Admin; after
// that, Admins create every other account from the CRM.
//
//   MONGODB_URI="mongodb+srv://..." node scripts/create-admin.mjs "Full Name" 9876543210
//   (or: node --env-file=.env.local scripts/create-admin.mjs "Full Name" 9876543210)
//
// The password is read from ADMIN_PASSWORD or asked for interactively.
// Only a scrypt hash of it is stored, never the password itself.
import { MongoClient } from "mongodb";
import { randomBytes, randomUUID, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, exit } from "node:process";

const scrypt = promisify(scryptCb);
const [fullName, rawMobile] = process.argv.slice(2);
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "payandserve_ldp";

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  exit(1);
}

if (!fullName || !rawMobile) fail('Usage: node scripts/create-admin.mjs "Full Name" 9876543210');
if (!uri) fail("Set MONGODB_URI (see .env.example).");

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

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const db = client.db(dbName);
  const profiles = db.collection("profiles");
  await profiles.createIndex({ mobile: 1 }, { unique: true, name: "profiles_mobile_unique" });

  if (await profiles.findOne({ mobile })) fail("An employee with this mobile number already exists.");

  const id = randomUUID();
  const now = new Date();
  await profiles.insertOne({
    _id: id,
    full_name: fullName.trim(),
    mobile,
    role: "admin",
    is_active: true,
    password_hash: passwordHash,
    failed_logins: 0,
    locked_until: null,
    last_login_at: null,
    created_by: null,
    created_at: now,
    updated_at: now,
  });
  await db.collection("audit_logs").insertOne({
    _id: randomUUID(),
    actor_id: null,
    action: "employee.created",
    entity_type: "profile",
    entity_id: id,
    details: { full_name: fullName.trim(), mobile, role: "admin", via: "create-admin script" },
    created_at: now,
  });
  console.log(`\n✔ Admin ${fullName} created. Sign in with mobile ${mobile}.\n`);
} catch (e) {
  fail(`Could not create the Admin: ${e.message}`);
} finally {
  await client.close();
}
