"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import * as admin from "@/lib/services/admin";
import { toActionError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import {
  createEmployeeSchema,
  fieldErrors,
  resetPasswordSchema,
  setManagerSchema,
  updateEmployeeSchema,
} from "@/lib/validation";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

export async function createEmployee(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = createEmployeeSchema.safeParse({
    full_name: str(formData, "full_name"),
    mobile: str(formData, "mobile"),
    role: str(formData, "role"),
    password: str(formData, "password"),
    team_id: str(formData, "team_id"),
    manager_id: str(formData, "manager_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  let id: string;
  try {
    id = await admin.createEmployee(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not create the employee. Try again.");
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/employees/${id}?created=1`);
}

export async function updateEmployee(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = updateEmployeeSchema.safeParse({
    id: str(formData, "id"),
    full_name: str(formData, "full_name"),
    mobile: str(formData, "mobile"),
    role: str(formData, "role"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await admin.updateEmployee(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not save the changes.");
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Employee details saved." };
}

export async function setEmployeeActive(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const active = str(formData, "active") === "true";
  try {
    await admin.setEmployeeActive(me, str(formData, "id"), active);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: active ? "Account activated." : "Account deactivated. They can no longer sign in." };
}

export async function resetEmployeePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = resetPasswordSchema.safeParse({
    id: str(formData, "id"),
    password: str(formData, "password"),
    confirm: str(formData, "confirm"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await admin.resetEmployeePassword(me, parsed.data.id, parsed.data.password);
  } catch (e) {
    return toActionError(e, "Could not reset the password.");
  }
  return { ok: true, message: "Password reset. Share the new password with the employee privately." };
}

export async function setReportingManager(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = setManagerSchema.safeParse({
    telecaller_id: str(formData, "telecaller_id"),
    manager_id: str(formData, "manager_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await admin.setReportingManager(me, parsed.data.telecaller_id, parsed.data.manager_id);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: parsed.data.manager_id ? "Reporting manager updated." : "Reporting manager removed." };
}
