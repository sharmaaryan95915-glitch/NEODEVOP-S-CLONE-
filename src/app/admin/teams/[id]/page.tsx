import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { UsersRound } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { getTeam, listPastMembers, listTeamMembers } from "@/lib/data/teams";
import { listActiveByRole, listEmployees } from "@/lib/data/employees";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/form-message";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar } from "@/components/employees/employee-list";
import { formatMobile } from "@/lib/auth/identity";
import { formatDate } from "@/lib/format";
import { TeamForm } from "../team-form";
import { AddMembersButton, RemoveMemberButton } from "./members";
import { TeamManagerCard } from "./manager-card";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  const { created } = await searchParams;
  const team = await getTeam(id);
  if (!team) notFound();

  const [members, past, managers, telecallers] = await Promise.all([
    listTeamMembers(id),
    listPastMembers(id),
    listActiveByRole("sales_manager"),
    listEmployees({ role: "telecaller", status: "active" }),
  ]);
  const candidates = telecallers.filter((t) => t.team_id !== id);

  return (
    <>
      <PageHeader
        title={team.name}
        description={team.manager_name ? `Led by ${team.manager_name}` : "No Sales Manager assigned yet"}
        back={{ href: "/admin/teams", label: "Teams" }}
        actions={!team.is_active && <Badge tone="red">Inactive team</Badge>}
      />
      {created && <div className="mb-6"><Notice tone="success">Team created. Add Telecallers below.</Notice></div>}

      <div className="mb-6">
        <TeamManagerCard teamId={id} managerId={team.manager_id} managerName={team.manager_name} managers={managers} disabled={!team.is_active} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader
            title={`Members (${members.length})`}
            description={team.manager_name ? `Every member reports to ${team.manager_name}.` : "Assign a manager so members have a reporting line."}
            action={<AddMembersButton teamId={id} teamName={team.name} candidates={candidates} disabled={!team.is_active} />}
          />
          {members.length === 0 ? (
            <EmptyState icon={UsersRound} title="No members yet">Add Telecallers to this team. Anyone in another team will be transferred.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar name={m.full_name} />
                  <Link href={`/admin/employees/${m.id}`} className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink hover:text-pay">{m.full_name}</span>
                    <span className="tabular block text-sm text-slate">{formatMobile(m.mobile)}</span>
                    {m.manager_id !== team.manager_id && (
                      <span className="block text-xs text-warn">Reports to {m.manager_name ?? "no one"}</span>
                    )}
                  </Link>
                  {!m.is_active && <StatusBadge active={false} />}
                  <RemoveMemberButton profileId={m.id} name={m.full_name} />
                </li>
              ))}
            </ul>
          )}
          {past.length > 0 && (
            <details className="border-t border-line">
              <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-slate hover:text-ink">Past members ({past.length})</summary>
              <ul className="divide-y divide-line">
                {past.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3 px-5 py-2.5 text-sm">
                    <Link href={`/admin/employees/${p.profile_id}`} className="text-ink hover:text-pay">{p.full_name}</Link>
                    <span className="text-slate">{formatDate(p.started_at)} to {formatDate(p.ended_at)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>

        <Card>
          <CardHeader title="Team settings" />
          <CardBody className="py-5"><TeamForm team={team} managers={managers} /></CardBody>
        </Card>
      </div>
    </>
  );
}
