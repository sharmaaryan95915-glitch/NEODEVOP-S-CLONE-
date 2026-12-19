"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { col } from "@/lib/db/schema";
import { DUMMY_HASH, hashPassword, verifyPassword } from "@/lib/auth/password";
import { endSession, requireProfile, startSession } from "@/lib/auth/session";
import { changePasswordSchema, fieldErrors, loginSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { ROLE_HOME } from "@/lib/roles";
import { isDbConfigured } from "@/lib/env";

const INVALID_LOGIN = "Mobile number or password is incorrect.";
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!isDbConfigured()) return { ok: false, message: "Sign-in is not available yet. The database is not connected." };
  const parsed = loginSchema.safeParse({
    mobile: String(formData.get("mobile") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const db = await getDb();
  const user = await col.profiles(db).findOne({ mobile: parsed.data.mobile });

  // Always run the hash, so an unknown number takes as long as a wrong password
  const valid = await verifyPassword(parsed.data.password, user?.password_hash ?? DUMMY_HASH);
  if (!user) return { ok: false, message: INVALID_LOGIN };

  if (user.locked_until && user.locked_until > new Date()) {
    return { ok: false, message: `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes, or ask your Admin to reset your password.` };
  }
  if (!valid) {
    const failures = (user.failed_logins ?? 0) + 1;
    await col.profiles(db).updateOne(
      { _id: user._id },
      { $set: { failed_logins: failures >= MAX_FAILURES ? 0 : failures, locked_until: failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null } },
    );
    return { ok: false, message: INVALID_LOGIN };
  }
  if (!user.is_active) return { ok: false, message: "This account is deactivated. Contact your Admin." };

  await col.profiles(db).updateOne({ _id: user._id }, { $set: { failed_logins: 0, locked_until: null, last_login_at: new Date() } });
  await startSession(user._id);
  redirect(ROLE_HOME[user.role]);
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireProfile();
  const parsed = changePasswordSchema.safeParse({
    current: String(formData.get("current") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const db = await getDb();
  const user = await col.profiles(db).findOne({ _id: me.id });
  if (!user || !(await verifyPassword(parsed.data.current, user.password_hash))) {
    return { ok: false, fieldErrors: { current: "Current password is incorrect." } };
  }
  await col.profiles(db).updateOne({ _id: me.id }, { $set: { password_hash: await hashPassword(parsed.data.password), updated_at: new Date() } });
  await col.audit(db).insertOne({
    _id: randomUUID(), actor_id: me.id, action: "employee.password_changed", entity_type: "profile", entity_id: me.id, details: {}, created_at: new Date(),
  });
  return { ok: true, message: "Password changed." };
}
