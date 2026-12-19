import "server-only";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { col } from "@/lib/db/schema";
import { isDbConfigured } from "@/lib/env";
import { ROLE_HOME, type Role } from "@/lib/roles";

export const SESSION_COOKIE = "ldp_session";
const SESSION_DAYS = 7;

export type CurrentProfile = {
  id: string;
  full_name: string;
  mobile: string;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Starts a session: random token in an HttpOnly cookie, only its hash in the database. */
export async function startSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  const db = await getDb();
  await col.sessions(db).insertOne({ _id: hashToken(token), user_id: userId, created_at: now, expires_at: expires });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await col.sessions(db).deleteOne({ _id: hashToken(token) });
  }
  store.delete(SESSION_COOKIE);
}

/** Signs a user out everywhere (used on deactivation and password reset). */
export async function endAllSessionsFor(userId: string): Promise<void> {
  const db = await getDb();
  await col.sessions(db).deleteMany({ user_id: userId });
}

/** The signed-in employee, or null. Cached for the duration of one request. */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
  if (!isDbConfigured()) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDb();
  const session = await col.sessions(db).findOne({ _id: hashToken(token), expires_at: { $gt: new Date() } });
  if (!session) return null;

  const p = await col.profiles(db).findOne({ _id: session.user_id });
  if (!p) return null;
  return {
    id: p._id,
    full_name: p.full_name,
    mobile: p.mobile,
    role: p.role,
    is_active: p.is_active,
    last_login_at: p.last_login_at?.toISOString() ?? null,
    created_at: p.created_at.toISOString(),
  };
});

/** Any active employee. Signed-out or deactivated users go to the login page. */
export async function requireProfile(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.is_active) redirect("/login?reason=inactive");
  return profile;
}

/** An active employee with one of the given roles; others go to their own home. */
export async function requireRole(...roles: Role[]): Promise<CurrentProfile> {
  const profile = await requireProfile();
  if (!roles.includes(profile.role)) redirect(ROLE_HOME[profile.role]);
  return profile;
}
