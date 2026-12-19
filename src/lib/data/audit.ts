import "server-only";
import { rows } from "@/lib/db/client";
import type { AuditEntry } from "./types";
import { isAdmin, isUuid, viewer } from "./scope";

/** Admin-only. Audit entries are append-only (the database refuses updates and deletes). */
export async function listAuditLogs(opts: { entityId?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const entityId = opts.entityId && isUuid(opts.entityId) ? opts.entityId : null;
  if (opts.entityId && !entityId) return [];
  const r = await rows<{
    id: string; action: string; entity_type: string; entity_id: string | null;
    details: Record<string, unknown> | null; created_at: Date; actor_name: string | null;
  }>(
    v.db,
    `select l.id, l.action, l.entity_type, l.entity_id, l.details, l.created_at, p.full_name as actor_name
       from audit_logs l left join profiles p on p.id = l.actor_id
      where ($1::uuid is null or l.entity_id = $1)
      order by l.created_at desc limit $2`,
    [entityId, Math.min(opts.limit ?? 50, 500)],
  );
  return r.map((x) => ({ ...x, details: x.details ?? {}, created_at: x.created_at.toISOString() }));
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
  "customer.created": "Added customer",
  "customer.updated": "Edited customer",
  "customer.reassigned": "Reassigned customer",
};

export function auditActionLabel(action: string) {
  return ACTION_LABEL[action] ?? action;
}
