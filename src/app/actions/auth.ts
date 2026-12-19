"use server";

import { redirect } from "next/navigation";
import { getDb, one, withTransaction } from "@/lib/db/client";
import type { ProfileRow } from "@/lib/db/schema";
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
  const user = await one<ProfileRow>(db, "select * from profiles where mobile = $1", [parsed.data.mobile]);

  // Always run the hash, so an unknown number takes as long as a wrong password
  const valid = await verifyPassword(parsed.data.password, user?.password_hash ?? DUMMY_HASH);
  if (!user) return { ok: false, message: INVALID_LOGIN };

  if (user.locked_until && user.locked_until > new Date()) {
    return { ok: false, message: `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes, or ask your Admin to reset your password.` };
  }
  if (!valid) {
    // Counted atomically, so parallel guesses cannot skip the lock
    await db.query(
      `update profiles
          set failed_logins = case when failed_logins + 1 >= $2 then 0 else failed_logins + 1 end,
              locked_until  = case when failed_logins + 1 >= $2 then now() + make_interval(mins => $3) else locked_until end
        where id = $1`,
      [user.id, MAX_FAILURES, LOCK_MINUTES],
    );
    return { ok: false, message: INVALID_LOGIN };
  }
  if (!user.is_active) return { ok: false, message: "This account is deactivated. Contact your Admin." };

  await db.query("update profiles set failed_logins = 0, locked_until = null, last_login_at = now() where id = $1", [user.id]);
  await startSession(user.id);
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
  const user = await one<ProfileRow>(db, "select * from profiles where id = $1", [me.id]);
  if (!user || !(await verifyPassword(parsed.data.current, user.password_hash))) {
    return { ok: false, fieldErrors: { current: "Current password is incorrect." } };
  }
  const hash = await hashPassword(parsed.data.password);
  await withTransaction(async (c) => {
    await c.query("update profiles set password_hash = $2, updated_at = now() where id = $1", [me.id, hash]);
    await c.query(
      "insert into audit_logs (actor_id, action, entity_type, entity_id) values ($1, 'employee.password_changed', 'profile', $1)",
      [me.id],
    );
  });
  return { ok: true, message: "Password changed." };
}
