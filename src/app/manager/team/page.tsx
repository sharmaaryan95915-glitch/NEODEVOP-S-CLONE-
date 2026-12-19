import type { Metadata } from "next";
import { Users } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { listEmployees } from "@/lib/data/employees";
import { listTeams } from "@/lib/data/teams";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { EmployeeList } from "@/components/employees/employee-list";

export const metadata: Metadata = { title: "My team" };

export default async function ManagerTeamPage() {
  await requireRole("sales_manager");
  const [teams, people] = await Promise.all([listTeams(), listEmployees({ role: "telecaller" })]);
  const outside = people.filter((p) => !teams.some((t) => t.id === p.team_id));

  return (
    <>
      <PageHeader title="My team" description="Telecallers in your teams or reporting to you. Contact your Admin to add, move or deactivate someone." />
      <div className="space-y-6">
        {teams.map((t) => {
          const members = people.filter((p) => p.team_id === t.id);
          return (
            <Card key={t.id}>
              <CardHeader title={t.name} description={`${members.length} ${members.length === 1 ? "Telecaller" : "Telecallers"}${t.description ? `. ${t.description}` : ""}`} />
              {members.length === 0 ? (
                <EmptyState icon={Users} title="No members yet">Your Admin adds Telecallers to this team.</EmptyState>
              ) : (
                <EmployeeList employees={members} showTeam={false} />
              )}
            </Card>
          );
        })}
        {outside.length > 0 && (
          <Card>
            <CardHeader title="Reporting to you from other teams" />
            <EmployeeList employees={outside} />
          </Card>
        )}
        {teams.length === 0 && outside.length === 0 && (
          <Card><EmptyState icon={Users} title="No team members yet">Your Admin will assign you a team and Telecallers.</EmptyState></Card>
        )}
      </div>
    </>
  );
}
