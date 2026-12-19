import type { Metadata } from "next";
import { Phone, UserRound, UsersRound } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { getMyManager } from "@/lib/data/employees";
import { listTeams } from "@/lib/data/teams";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/employees/employee-list";
import { formatMobile } from "@/lib/auth/identity";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function TelecallerDashboard() {
  const me = await requireRole("telecaller");
  const [manager, teams] = await Promise.all([getMyManager(), listTeams()]);
  const team = teams[0] ?? null;

  return (
    <>
      <header className="mb-8">
        <p className="text-slate">Hello, {me.full_name.split(" ")[0]}</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-[28px]">Your workspace</h1>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Reporting manager" />
          <CardBody>
            {manager ? (
              <div className="flex items-center gap-3">
                <Avatar name={manager.full_name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold text-ink">{manager.full_name}</p>
                  <p className="text-sm text-slate">Since {formatDate(manager.since)}</p>
                </div>
                <a href={`tel:+91${manager.mobile}`} className="grid size-11 place-items-center rounded-xl bg-pay text-white hover:bg-pay-dark" aria-label={`Call ${manager.full_name} on ${formatMobile(manager.mobile)}`}>
                  <Phone className="size-5" />
                </a>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-slate"><UserRound className="size-4" aria-hidden />No reporting manager assigned yet. Your Admin will set one.</p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Team" />
          <CardBody>
            {team ? (
              <>
                <p className="font-display text-lg font-semibold text-ink">{team.name}</p>
                {team.description && <p className="mt-1 text-sm text-slate">{team.description}</p>}
                {/* Telecallers cannot read other profiles, so the manager's name comes from get_my_manager() */}
                {team.manager_id ? (
                  team.manager_id === manager?.id && <p className="mt-3 text-sm text-slate">Led by {manager.full_name}</p>
                ) : (
                  <p className="mt-3 text-sm text-slate">This team has no manager yet.</p>
                )}
              </>
            ) : (
              <p className="flex items-center gap-2 text-sm text-slate"><UsersRound className="size-4" aria-hidden />You are not in a team yet.</p>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-4">
        <CardBody className="py-6">
          <h2 className="text-base font-semibold">Leads and calls</h2>
          <p className="mt-1 text-sm text-slate">Partner leads assigned to you and your call activity will appear here once lead management goes live.</p>
        </CardBody>
      </Card>
    </>
  );
}
