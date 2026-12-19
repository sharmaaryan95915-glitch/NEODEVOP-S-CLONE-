"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import * as admin from "@/lib/services/admin";
import { toActionError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import { assignMembersSchema, fieldErrors, teamManagerSchema, teamSchema, updateTeamSchema } from "@/lib/validation";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

export async function createTeam(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = teamSchema.safeParse({
    name: str(formData, "name"),
    description: str(formData, "description"),
    manager_id: str(formData, "manager_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  let id: string;
  try {
    id = await admin.createTeam(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not create the team.");
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/teams/${id}?created=1`);
}

export async function updateTeam(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = updateTeamSchema.safeParse({
    id: str(formData, "id"),
    name: str(formData, "name"),
    description: str(formData, "description"),
    manager_id: str(formData, "manager_id"),
    is_active: str(formData, "is_active") || "true",
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await admin.updateTeam(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not save the team.");
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Team saved." };
}

export async function assignTeamMembers(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = assignMembersSchema.safeParse({
    team_id: str(formData, "team_id"),
    profile_ids: formData.getAll("profile_ids").map(String),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  let n: number;
  try {
    n = await admin.assignToTeam(me, parsed.data.team_id, parsed.data.profile_ids);
  } catch (e) {
    return toActionError(e, "Could not add the members.");
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: n === 1 ? "1 Telecaller added to the team." : `${n} Telecallers added to the team.` };
}

export async function moveEmployeeToTeam(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const profileId = str(formData, "profile_id");
  const teamId = str(formData, "team_id");
  try {
    if (teamId) await admin.assignToTeam(me, teamId, [profileId]);
    else await admin.removeFromTeam(me, profileId);
  } catch (e) {
    return toActionError(e, "Could not change the team.");
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: teamId ? "Team updated." : "Removed from team." };
}

export async function assignTeamManager(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireRole("admin");
  const parsed = teamManagerSchema.safeParse({ team_id: str(formData, "team_id"), manager_id: str(formData, "manager_id") });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await admin.setTeamManager(me, parsed.data.team_id, parsed.data.manager_id);
  } catch (e) {
    return toActionError(e, "Could not change the manager.");
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: parsed.data.manager_id ? "Manager assigned. Every member now reports to them." : "Manager removed from the team." };
}
