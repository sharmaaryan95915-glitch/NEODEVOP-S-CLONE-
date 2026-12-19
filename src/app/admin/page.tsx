import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus, UsersRound, History } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { countEmployees } from "@/lib/data/employees";
import { listTeams } from "@/lib/data/teams";
import { listAuditLogs, auditActionLabel } from "@/lib/data/audit";
import { Card, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/format";
import { customerStats } from "@/lib/data/customers";
import { CustomerSummary } from "@/components/customers/customer-summary";

export const metadata: Metadata = { title: "Admin dashboard" };

export default async function AdminDashboard() {
  const me = await requireRole("admin");
  const [counts, teams, activity, stats] = await Promise.all([countEmployees(), listTeams(), listAuditLogs({ limit: 8 }), customerStats()]);
  const activeTeams = teams.filter((t) => t.is_active);
  const unassigned = activeTeams.filter((t) => !t.manager_id).length;

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-slate">Good to see you, {me.full_name.split(" ")[0]}</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-[28px]">Organisation overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href="/admin/teams/new" variant="secondary"><UsersRound className="size-4" />New team</LinkButton>
          <LinkButton href="/admin/employees/new"><UserPlus className="size-4" />Add employee</LinkButton>
        </div>
      </header>

      <section aria-label="Headcount" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active employees" value={counts.active} sub={counts.inactive ? `${counts.inactive} deactivated` : "None deactivated"} href="/admin/employees?status=active" />
        <Stat label="Sales Managers" value={counts.sales_manager} sub="Active" href="/admin/employees?role=sales_manager" />
        <Stat label="Telecallers" value={counts.telecaller} sub="Active" href="/admin/employees?role=telecaller" />
        <Stat label="Teams" value={activeTeams.length} sub={unassigned ? `${unassigned} without a manager` : "All have a manager"} href="/admin/teams" warn={unassigned > 0} />
      </section>

      <div className="mb-6">
        <CustomerSummary stats={stats} title="Customers" showPeople />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Teams" description="Size and leadership of each active team." action={<Link href="/admin/teams" className="text-sm font-medium text-pay hover:underline">All teams</Link>} />
          {activeTeams.length === 0 ? (
            <EmptyState icon={UsersRound} title="No teams yet" action={<LinkButton href="/admin/teams/new" size="sm">Create the first team</LinkButton>}>
              Create a team, give it a Sales Manager and add Telecallers.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {activeTeams.slice(0, 6).map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/teams/${t.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-mist/60">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{t.name}</span>
                      <span className="block truncate text-sm text-slate">{t.manager_name ?? "No manager assigned"}</span>
                    </span>
                    <span className="tabular text-right">
                      <span className="block font-display text-lg font-semibold text-ink">{t.member_count}</span>
                      <span className="block text-xs text-slate">{t.member_count === 1 ? "member" : "members"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent activity" action={<Link href="/admin/activity" className="text-sm font-medium text-pay hover:underline">Full log</Link>} />
          {activity.length === 0 ? (
            <EmptyState icon={History} title="No activity yet">Changes to employees and teams will be recorded here.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {activity.map((a) => (
                <li key={a.id} className="px-5 py-3">
                  <p className="text-sm font-medium text-ink">{auditActionLabel(a.action)}</p>
                  <p className="text-xs text-slate">{a.actor_name ?? "System"}, {formatDateTime(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, sub, href, warn }: { label: string; value: number; sub: string; href: string; warn?: boolean }) {
  return (
    <Link href={href} className="rounded-2xl border border-line bg-white p-4 transition-colors hover:border-pay/40 sm:p-5">
      <p className="text-sm text-slate">{label}</p>
      <p className="tabular mt-2 font-display text-3xl font-semibold text-ink">{value}</p>
      <p className={warn ? "mt-1 text-xs font-medium text-warn" : "mt-1 text-xs text-slate"}>{sub}</p>
    </Link>
  );
}
