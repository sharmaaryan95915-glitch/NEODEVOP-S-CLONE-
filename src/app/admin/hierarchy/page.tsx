import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { listEmployees } from "@/lib/data/employees";
import { listTeams } from "@/lib/data/teams";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { RoleBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/employees/employee-list";
import type { EmployeeRow } from "@/lib/data/types";

export const metadata: Metadata = { title: "Reporting hierarchy" };

export default async function HierarchyPage() {
  await requireRole("admin");
  const [people, teams] = await Promise.all([listEmployees({ status: "active" }), listTeams({ activeOnly: true })]);

  const admins = people.filter((p) => p.role === "admin");
  const managers = people.filter((p) => p.role === "sales_manager");
  const telecallers = people.filter((p) => p.role === "telecaller");
  const reportsTo = (managerId: string) => telecallers.filter((t) => t.manager_id === managerId);
  const orphans = telecallers.filter((t) => !t.manager_id || !managers.some((m) => m.id === t.manager_id));
  const teamlessTeams = teams.filter((t) => !t.manager_id);

  return (
    <>
      <PageHeader title="Reporting hierarchy" description="Active employees by reporting line: Admins, then Sales Managers, their teams and the Telecallers who report to them." />

      <Card className="mb-6 p-5">
        <h2 className="mb-3 text-base font-semibold">Admins</h2>
        <div className="flex flex-wrap gap-2">
          {admins.map((a) => <Person key={a.id} p={a} />)}
        </div>
      </Card>

      <div className="space-y-4">
        {managers.map((m) => {
          const led = teams.filter((t) => t.manager_id === m.id);
          const reports = reportsTo(m.id);
          return (
            <Card key={m.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 border-b border-line bg-pay-50/60 px-5 py-4">
                <Avatar name={m.full_name} />
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/employees/${m.id}`} className="font-display font-semibold text-ink hover:text-pay">{m.full_name}</Link>
                  <p className="text-sm text-slate">
                    {led.length ? led.map((t) => t.name).join(", ") : "No team"}
                  </p>
                </div>
                <p className="tabular text-sm text-slate">{reports.length} {reports.length === 1 ? "Telecaller" : "Telecallers"}</p>
              </div>
              {reports.length === 0 ? (
                <p className="px-5 py-4 text-sm text-slate">No Telecallers report to this manager.</p>
              ) : (
                <ul className="relative ml-[38px] border-l-2 border-serve/40 py-2">
                  {reports.map((t) => (
                    <li key={t.id} className="relative flex items-center gap-3 py-2 pl-6 pr-5">
                      <span className="absolute left-0 top-1/2 h-0.5 w-4 bg-serve/40" aria-hidden />
                      <Link href={`/admin/employees/${t.id}`} className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink hover:text-pay">{t.full_name}</span>
                        <span className="block text-xs text-slate">{t.team_name ?? "Not in a team"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}

        {(orphans.length > 0 || teamlessTeams.length > 0) && (
          <Card className="border-warn/40 p-5">
            <h2 className="text-base font-semibold">Needs attention</h2>
            {orphans.length > 0 && (
              <>
                <p className="mb-3 mt-1 text-sm text-slate">Telecallers without an active reporting manager.</p>
                <div className="flex flex-wrap gap-2">{orphans.map((t) => <Person key={t.id} p={t} />)}</div>
              </>
            )}
            {teamlessTeams.length > 0 && (
              <p className="mt-4 text-sm text-slate">
                Teams without a manager:{" "}
                {teamlessTeams.map((t, i) => (
                  <span key={t.id}>{i > 0 && ", "}<Link href={`/admin/teams/${t.id}`} className="font-medium text-pay hover:underline">{t.name}</Link></span>
                ))}
              </p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}

function Person({ p }: { p: EmployeeRow }) {
  return (
    <Link href={`/admin/employees/${p.id}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 hover:border-pay/40">
      <Avatar name={p.full_name} />
      <span className="text-sm font-medium text-ink">{p.full_name}</span>
      {p.role !== "telecaller" && <RoleBadge role={p.role} />}
    </Link>
  );
}
