"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/session";
import { loginEmailFor } from "@/lib/auth/identity";
import { friendlyDbError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import {
  createEmployeeSchema,
  fieldErrors,
  resetPasswordSchema,
  setManagerSchema,
  updateEmployeeSchema,
} from "@/lib/validation";

const BAN_FOREVER = "876000h"; // ~100 years

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

export async function createEmployee(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = createEmployeeSchema.safeParse({
    full_name: str(formData, "full_name"),
    mobile: str(formData, "mobile"),
    role: str(formData, "role"),
    password: str(formData, "password"),
    team_id: str(formData, "team_id"),
    manager_id: str(formData, "manager_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("mobile", input.mobile)
    .maybeSingle();
  if (existing) return { ok: false, fieldErrors: { mobile: "This mobile number is already registered." } };

  // 1. Login account in Supabase Auth (password is hashed by Supabase, never stored by us)
  const admin = createAdminClient();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: loginEmailFor(input.mobile),
    password: input.password,
    email_confirm: true,
  });
  if (authError || !created.user) {
    if (authError?.code === "email_exists") {
      return { ok: false, fieldErrors: { mobile: "A login account already exists for this mobile number." } };
    }
    if (authError?.code === "weak_password") {
      return { ok: false, fieldErrors: { password: "Choose a stronger password." } };
    }
    console.error("createUser failed", authError);
    return { ok: false, message: "Could not create the login account. Try again." };
  }

  // 2. Profile, team and reporting line, checked and audited in the database
  const { error } = await supabase.rpc("admin_register_employee", {
    p_user_id: created.user.id,
    p_full_name: input.full_name,
    p_mobile: input.mobile,
    p_role: input.role,
    p_manager_id: input.manager_id,
    p_team_id: input.team_id,
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: friendlyDbError(error, "Could not create the employee. Try again.") };
  }

  revalidatePath("/admin", "layout");
  redirect(`/admin/employees/${created.user.id}?created=1`);
}

export async function updateEmployee(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = updateEmployeeSchema.safeParse({
    id: str(formData, "id"),
    full_name: str(formData, "full_name"),
    mobile: str(formData, "mobile"),
    role: str(formData, "role"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("profiles")
    .select("mobile")
    .eq("id", input.id)
    .maybeSingle();
  if (!current) return { ok: false, message: "Employee not found." };

  const admin = createAdminClient();
  const mobileChanged = current.mobile !== input.mobile;
  if (mobileChanged) {
    // The login is keyed on the mobile number, so move it first
    const { error } = await admin.auth.admin.updateUserById(input.id, {
      email: loginEmailFor(input.mobile),
      email_confirm: true,
    });
    if (error) {
      return {
        ok: false,
        fieldErrors: { mobile: error.code === "email_exists" ? "This mobile number is already registered." : "Could not update the login for this mobile number." },
      };
    }
  }

  const { error } = await supabase.rpc("admin_update_employee", {
    p_id: input.id,
    p_full_name: input.full_name,
    p_mobile: input.mobile,
    p_role: input.role,
  });
  if (error) {
    if (mobileChanged) {
      await admin.auth.admin.updateUserById(input.id, { email: loginEmailFor(current.mobile), email_confirm: true });
    }
    return { ok: false, message: friendlyDbError(error, "Could not save the changes.") };
  }

  revalidatePath("/admin", "layout");
  return { ok: true, message: "Employee details saved." };
}

export async function setEmployeeActive(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const id = str(formData, "id");
  const active = str(formData, "active") === "true";

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_employee_active", { p_id: id, p_active: active });
  if (error) return { ok: false, message: friendlyDbError(error) };

  // Block or restore sign-in at the Auth level as well
  const { error: banError } = await createAdminClient().auth.admin.updateUserById(id, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (banError) console.error("ban update failed", banError);

  revalidatePath("/admin", "layout");
  return { ok: true, message: active ? "Account activated." : "Account deactivated. They can no longer sign in." };
}

export async function resetEmployeePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = resetPasswordSchema.safeParse({
    id: str(formData, "id"),
    password: str(formData, "password"),
    confirm: str(formData, "confirm"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  // Checks admin rights and writes the audit entry before touching Auth
  const { error: logError } = await supabase.rpc("admin_log_password_reset", { p_id: parsed.data.id });
  if (logError) return { ok: false, message: friendlyDbError(logError) };

  const { error } = await createAdminClient().auth.admin.updateUserById(parsed.data.id, {
    password: parsed.data.password,
  });
  if (error) {
    return { ok: false, message: error.code === "weak_password" ? "Choose a stronger password." : "Could not reset the password." };
  }
  return { ok: true, message: "Password reset. Share the new password with the employee privately." };
}

export async function setReportingManager(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = setManagerSchema.safeParse({
    telecaller_id: str(formData, "telecaller_id"),
    manager_id: str(formData, "manager_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_reporting_manager", {
    p_telecaller_id: parsed.data.telecaller_id,
    p_manager_id: parsed.data.manager_id,
  });
  if (error) return { ok: false, message: friendlyDbError(error) };

  revalidatePath("/admin", "layout");
  return { ok: true, message: parsed.data.manager_id ? "Reporting manager updated." : "Reporting manager removed." };
}
