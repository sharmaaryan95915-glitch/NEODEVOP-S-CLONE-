import type { Metadata } from "next";
import Link from "next/link";
import { UsersRound } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { listEmployees } from "@/lib/data/employees";
import { listTeams } from "@/lib/data/teams";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar } from "@/components/employees/employee-list";
import { formatMobile } from "@/lib/auth/identity";
import { customerStats } from "@/lib/data/customers";
import { CustomerSummary } from "@/components/customers/customer-summary";

export const metadata: Metadata = { title: "Dashboard" };

export default async function ManagerDashboard() {
  const me = await requireRole("sales_manager");
  // RLS limits both lists to this manager's own teams and Telecallers
  const [teams, people, stats] = await Promise.all([listTeams(), listEmployees({ role: "telecaller" }), customerStats()]);
  const active = people.filter((p) => p.is_active);

  return (
    <>
      <header className="mb-8">
        <p className="text-slate">Hello, {me.full_name.split(" ")[0]}</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-[28px]">Your team at a glance</h1>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Summary">
        <Stat label="Teams you lead" value={teams.length} />
        <Stat label="Telecallers" value={active.length} />
        <Stat label="Deactivated" value={people.length - active.length} className="hidden sm:block" />
      </section>

      <div className="mb-6">
        <CustomerSummary stats={stats} title="Team customers" showPeople />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {teams.length === 0 ? (
          <Card className="lg:col-span-2">
            <EmptyState icon={UsersRound} title="You are not leading a team yet">Your Admin will assign you a team. It will appear here.</EmptyState>
          </Card>
        ) : (
          teams.map((t) => {
            const members = active.filter((p) => p.team_id === t.id);
            return (
              <Card key={t.id}>
                <CardHeader title={t.name} description={t.description ?? undefined} action={<Link href="/manager/team" className="text-sm font-medium text-pay hover:underline">View team</Link>} />
                {members.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-slate">No Telecallers in this team yet.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {members.slice(0, 6).map((m) => (
                      <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                        <Avatar name={m.full_name} />
                        <span className="min-w-0 flex-1 truncate font-medium text-ink">{m.full_name}</span>
                        <a href={`tel:+91${m.mobile}`} className="tabular text-sm text-pay hover:underline">{formatMobile(m.mobile)}</a>
                      </li>
                    ))}
                    {members.length > 6 && <li className="px-5 py-3 text-sm text-slate">and {members.length - 6} more</li>}
                  </ul>
                )}
              </Card>
            );
          })
        )}
      </div>
    </>
  );
}

function Stat({ label, value, className = "" }: { label: string; value: number; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-white p-4 sm:p-5 ${className}`}>
      <p className="text-sm text-slate">{label}</p>
      <p className="tabular mt-2 font-display text-3xl font-semibold text-ink">{value}</p>
    </div>
  );
}
