import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AuditEntry } from "./types";

export async function listAuditLogs(opts: { entityId?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  const supabase = await createClient();
  let query = supabase
    .from("audit_logs")
    .select("id, action, entity_type, entity_id, details, created_at, actor:profiles!audit_logs_actor_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 50);
  if (opts.entityId) query = query.eq("entity_id", opts.entityId);
  const { data } = await query;
  return (data ?? []).map((r) => ({
    id: r.id,
    action: r.action,
    entity_type: r.entity_type,
    entity_id: r.entity_id,
    details: (r.details ?? {}) as Record<string, unknown>,
    created_at: r.created_at,
    actor_name: (r.actor as unknown as { full_name: string } | null)?.full_name ?? null,
  }));
}

const ACTION_LABEL: Record<string, string> = {
  "employee.created": "Added employee",
  "employee.updated": "Edited employee",
  "employee.activated": "Activated account",
  "employee.deactivated": "Deactivated account",
  "employee.manager_changed": "Changed reporting manager",
  "employee.password_reset": "Reset password",
  "team.created": "Created team",
  "team.updated": "Edited team",
  "team.member_added": "Added to team",
  "team.member_transferred": "Transferred team",
  "team.member_removed": "Removed from team",
};

export function auditActionLabel(action: string) {
  return ACTION_LABEL[action] ?? action;
}
