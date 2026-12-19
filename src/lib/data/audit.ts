import "server-only";
import { col } from "@/lib/db/schema";
import type { AuditEntry } from "./types";
import { isAdmin, viewer } from "./scope";

/** Admin-only. Audit entries are append-only: nothing in the app updates or deletes them. */
export async function listAuditLogs(opts: { entityId?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const rows = await col.audit(v.db)
    .find(opts.entityId ? { entity_id: opts.entityId } : {})
    .sort({ created_at: -1 })
    .limit(opts.limit ?? 50)
    .toArray();
  const actors = await col.profiles(v.db)
    .find({ _id: { $in: rows.map((r) => r.actor_id).filter((x): x is string => Boolean(x)) } }, { projection: { full_name: 1 } })
    .toArray();
  const name = new Map(actors.map((a) => [a._id, a.full_name]));
  return rows.map((r) => ({
    id: r._id,
    action: r.action,
    entity_type: r.entity_type,
    entity_id: r.entity_id,
    details: r.details ?? {},
    created_at: r.created_at.toISOString(),
    actor_name: r.actor_id ? (name.get(r.actor_id) ?? null) : null,
  }));
}

const ACTION_LABEL: Record<string, string> = {
  "employee.created": "Added employee",
  "employee.updated": "Edited employee",
  "employee.activated": "Activated account",
  "employee.deactivated": "Deactivated account",
  "employee.manager_changed": "Changed reporting manager",
  "employee.password_reset": "Reset password",
  "employee.password_changed": "Changed own password",
  "team.created": "Created team",
  "team.updated": "Edited team",
  "team.member_added": "Added to team",
  "team.member_transferred": "Transferred team",
  "team.member_removed": "Removed from team",
};

export function auditActionLabel(action: string) {
  return ACTION_LABEL[action] ?? action;
}
