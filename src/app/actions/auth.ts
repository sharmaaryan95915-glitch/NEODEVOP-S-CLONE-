"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginEmailFor } from "@/lib/auth/identity";
import { requireProfile } from "@/lib/auth/session";
import { changePasswordSchema, fieldErrors, loginSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { ROLE_HOME, isRole } from "@/lib/roles";

const INVALID_LOGIN = "Mobile number or password is incorrect.";

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    mobile: String(formData.get("mobile") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: loginEmailFor(parsed.data.mobile),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    // Banned (deactivated) accounts are reported the same way as bad credentials
    if (error?.code === "over_request_rate_limit" || error?.status === 429) {
      return { ok: false, message: "Too many sign-in attempts. Wait a few minutes and try again." };
    }
    if (error?.code === "user_banned") {
      return { ok: false, message: "This account is deactivated. Contact your Admin." };
    }
    return { ok: false, message: INVALID_LOGIN };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || !isRole(profile.role)) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message: profile ? "This account is deactivated. Contact your Admin." : INVALID_LOGIN,
    };
  }

  await supabase.rpc("record_login");
  redirect(ROLE_HOME[profile.role]);
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const parsed = changePasswordSchema.safeParse({
    current: String(formData.get("current") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  // Confirm the current password before changing it
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: loginEmailFor(profile.mobile),
    password: parsed.data.current,
  });
  if (verifyError) return { ok: false, fieldErrors: { current: "Current password is incorrect." } };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { ok: false, message: error.code === "weak_password" ? "Choose a stronger password." : "Could not change the password. Try again." };
  }
  return { ok: true, message: "Password changed." };
}
