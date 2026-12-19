#!/usr/bin/env node
// Creates an Admin account. Use it once to bootstrap the first Admin; after
// that, Admins create every other account from the CRM.
//
//   node --env-file=.env.local scripts/create-admin.mjs "Full Name" 9876543210
//
// The password is read from ADMIN_PASSWORD or asked for interactively.
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, exit } from "node:process";

const [fullName, rawMobile] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const domain = process.env.AUTH_EMAIL_DOMAIN || "staff.payandserve.internal";

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  exit(1);
}

if (!fullName || !rawMobile) fail('Usage: node --env-file=.env.local scripts/create-admin.mjs "Full Name" 9876543210');
if (!url || !key) fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example).");

let mobile = rawMobile.replace(/\D/g, "");
if (mobile.length === 12 && mobile.startsWith("91")) mobile = mobile.slice(2);
if (!/^[6-9]\d{9}$/.test(mobile)) fail("Mobile must be a 10-digit Indian number.");

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: stdin, output: stdout });
  password = await rl.question("Password for this Admin (min 8 chars, letters and numbers): ");
  rl.close();
}
if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  fail("Password must be at least 8 characters and include a letter and a number.");
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: existing } = await supabase.from("profiles").select("id").eq("mobile", mobile).maybeSingle();
if (existing) fail("An employee with this mobile number already exists.");

const { data, error } = await supabase.auth.admin.createUser({
  email: `m${mobile}@${domain}`,
  password,
  email_confirm: true,
});
if (error) fail(`Could not create the login: ${error.message}`);

const id = data.user.id;
const { error: profileError } = await supabase.from("profiles").insert({ id, full_name: fullName.trim(), mobile, role: "admin" });
if (profileError) {
  await supabase.auth.admin.deleteUser(id);
  fail(`Could not create the profile: ${profileError.message}`);
}

await supabase.from("audit_logs").insert({
  actor_id: null,
  action: "employee.created",
  entity_type: "profile",
  entity_id: id,
  details: { full_name: fullName.trim(), mobile, role: "admin", via: "create-admin script" },
});

console.log(`\n✔ Admin ${fullName} created. Sign in with mobile ${mobile}.\n`);
