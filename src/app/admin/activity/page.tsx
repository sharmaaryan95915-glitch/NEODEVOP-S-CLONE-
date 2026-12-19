import type { Metadata } from "next";
import { History } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { listAuditLogs, auditActionLabel } from "@/lib/data/audit";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Activity log" };

function summary(details: Record<string, unknown>) {
  const after = (details.after ?? details) as Record<string, unknown>;
  const name = after.full_name ?? after.name;
  return typeof name === "string" ? name : null;
}

export default async function ActivityPage() {
  await requireRole("admin");
  const logs = await listAuditLogs({ limit: 200 });
  return (
    <>
      <PageHeader title="Activity log" description="Every administrative change, newest first. Entries cannot be edited or deleted." />
      <Card>
        {logs.length === 0 ? (
          <EmptyState icon={History} title="No activity yet" />
        ) : (
          <ul className="divide-y divide-line">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">
                    {auditActionLabel(l.action)}
                    {summary(l.details) && <span className="font-normal text-slate">: {summary(l.details)}</span>}
                  </p>
                  <p className="text-xs text-slate">By {l.actor_name ?? "System"}</p>
                </div>
                <time className="text-xs text-slate" dateTime={l.created_at}>{formatDateTime(l.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
