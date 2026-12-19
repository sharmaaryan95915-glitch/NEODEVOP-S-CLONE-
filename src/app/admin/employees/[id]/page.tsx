import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getEmployee, getManagerHistory, getMembershipHistory, listActiveByRole } from "@/lib/data/employees";
import { listTeams, teamOptions } from "@/lib/data/teams";
import { listAuditLogs, auditActionLabel } from "@/lib/data/audit";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/form-message";
import { Avatar } from "@/components/employees/employee-list";
import { formatMobile } from "@/lib/auth/identity";
import { formatDate, formatDateTime } from "@/lib/format";
import { EditEmployeeForm, ManagerForm, ResetPasswordControl, StatusControl, TeamPlacementForm } from "./forms";
import Link from "next/link";

export const metadata: Metadata = { title: "Employee" };

export default async function EmployeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const me = await requireRole("admin");
  const { id } = await params;
  const { created } = await searchParams;
  const employee = await getEmployee(id);
  if (!employee) notFound();

  const isTelecaller = employee.role === "telecaller";
  const isManager = employee.role === "sales_manager";
  const [teams, managers, teamHistory, managerHistory, activity, ledTeams] = await Promise.all([
    isTelecaller ? teamOptions() : Promise.resolve([]),
    isTelecaller ? listActiveByRole("sales_manager") : Promise.resolve([]),
    getMembershipHistory(id),
    getManagerHistory(id),
    listAuditLogs({ entityId: id, limit: 20 }),
    isManager ? listTeams() : Promise.resolve([]),
  ]);
  const myTeams = ledTeams.filter((t) => t.manager_id === id);
  const isSelf = me.id === id;

  return (
    <>
      <PageHeader title={employee.full_name} back={{ href: "/admin/employees", label: "Employees" }} />
      {created && <div className="mb-6"><Notice tone="success">Employee created. They can now sign in with {formatMobile(employee.mobile)} and the temporary password.</Notice></div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardBody className="flex flex-wrap items-center gap-4 py-5">
              <Avatar name={employee.full_name} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="tabular text-lg font-medium text-ink">{formatMobile(employee.mobile)}</p>
                <div className="mt-1.5 flex flex-wrap gap-2"><RoleBadge role={employee.role} /><StatusBadge active={employee.is_active} /></div>
              </div>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                <dt className="text-slate">Added</dt><dd className="text-ink">{formatDate(employee.created_at)}</dd>
                <dt className="text-slate">Last sign-in</dt><dd className="text-ink">{formatDateTime(employee.last_login_at)}</dd>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Details" />
            <CardBody className="py-5"><EditEmployeeForm employee={employee} isSelf={isSelf} /></CardBody>
          </Card>

          {isTelecaller && (
            <Card>
              <CardHeader title="Team and reporting" description="Where this Telecaller sits in the hierarchy." />
              <CardBody className="space-y-6 py-5">
                <TeamPlacementForm profileId={id} teamId={employee.team_id} teams={teams} />
                <ManagerForm telecallerId={id} managerId={employee.manager_id} managers={managers} />
              </CardBody>
            </Card>
          )}

          {isManager && (
            <Card>
              <CardHeader title="Teams led" />
              {myTeams.length === 0 ? (
                <CardBody><p className="text-sm text-slate">Not leading a team yet. <Link href="/admin/teams" className="font-medium text-pay hover:underline">Assign them to a team</Link>.</p></CardBody>
              ) : (
                <ul className="divide-y divide-line">
                  {myTeams.map((t) => (
                    <li key={t.id}>
                      <Link href={`/admin/teams/${t.id}`} className="flex justify-between px-5 py-3 hover:bg-mist/60">
                        <span className="font-medium text-ink">{t.name}</span>
                        <span className="tabular text-sm text-slate">{t.member_count} members</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {(teamHistory.length > 0 || managerHistory.length > 0) && (
            <Card>
              <CardHeader title="Assignment history" description="Kept permanently, including past teams and managers." />
              <CardBody className="grid gap-6 sm:grid-cols-2">
                <Timeline title="Teams" items={teamHistory.map((h) => ({ id: h.id, label: h.team_name, from: h.started_at, to: h.ended_at }))} />
                <Timeline title="Reporting managers" items={managerHistory.map((h) => ({ id: h.id, label: h.manager_name, from: h.started_at, to: h.ended_at }))} />
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Account access" />
            <CardBody className="space-y-5">
              <StatusControl employee={employee} isSelf={isSelf} />
              <div className="border-t border-line pt-5"><ResetPasswordControl employee={employee} /></div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Activity" />
            {activity.length === 0 ? (
              <CardBody><p className="text-sm text-slate">No recorded changes.</p></CardBody>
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
      </div>
    </>
  );
}

function Timeline({ title, items }: { title: string; items: { id: string; label: string; from: string; to: string | null }[] }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-slate">None</p>
      ) : (
        <ol className="space-y-3 border-l-2 border-line pl-4">
          {items.map((i) => (
            <li key={i.id} className="relative">
              <span className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${i.to ? "bg-line" : "bg-serve ring-4 ring-serve-50"}`} aria-hidden />
              <p className="text-sm font-medium text-ink">{i.label}{!i.to && <span className="ml-2 text-xs font-normal text-ok">Current</span>}</p>
              <p className="text-xs text-slate">{formatDate(i.from)} to {i.to ? formatDate(i.to) : "now"}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
