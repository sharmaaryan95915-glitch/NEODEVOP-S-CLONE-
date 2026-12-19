"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import { assignMembersSchema, fieldErrors, teamSchema, updateTeamSchema } from "@/lib/validation";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

export async function createTeam(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = teamSchema.safeParse({
    name: str(formData, "name"),
    description: str(formData, "description"),
    manager_id: str(formData, "manager_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_create_team", {
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_manager_id: parsed.data.manager_id,
  });
  if (error || !data) {
    const message = friendlyDbError(error, "Could not create the team.");
    return message.includes("name") ? { ok: false, fieldErrors: { name: message } } : { ok: false, message };
  }

  revalidatePath("/admin", "layout");
  redirect(`/admin/teams/${data}?created=1`);
}

export async function updateTeam(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = updateTeamSchema.safeParse({
    id: str(formData, "id"),
    name: str(formData, "name"),
    description: str(formData, "description"),
    manager_id: str(formData, "manager_id"),
    is_active: str(formData, "is_active") || "true",
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_team", {
    p_id: parsed.data.id,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_manager_id: parsed.data.manager_id,
    p_is_active: parsed.data.is_active,
  });
  if (error) return { ok: false, message: friendlyDbError(error, "Could not save the team.") };

  revalidatePath("/admin", "layout");
  return { ok: true, message: "Team saved." };
}

export async function assignTeamMembers(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = assignMembersSchema.safeParse({
    team_id: str(formData, "team_id"),
    profile_ids: formData.getAll("profile_ids").map(String),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_assign_to_team", {
    p_team_id: parsed.data.team_id,
    p_profile_ids: parsed.data.profile_ids,
  });
  if (error) return { ok: false, message: friendlyDbError(error, "Could not add the members.") };

  revalidatePath("/admin", "layout");
  const n = Number(data ?? 0);
  return { ok: true, message: n === 1 ? "1 Telecaller added to the team." : `${n} Telecallers added to the team.` };
}

export async function moveEmployeeToTeam(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const profileId = str(formData, "profile_id");
  const teamId = str(formData, "team_id");

  const supabase = await createClient();
  const { error } = teamId
    ? await supabase.rpc("admin_assign_to_team", { p_team_id: teamId, p_profile_ids: [profileId] })
    : await supabase.rpc("admin_remove_from_team", { p_profile_id: profileId });
  if (error) return { ok: false, message: friendlyDbError(error, "Could not change the team.") };

  revalidatePath("/admin", "layout");
  return { ok: true, message: teamId ? "Team updated." : "Removed from team." };
}
