import type { Metadata } from "next";
import Link from "next/link";
import { GitBranch } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { listActiveByRole, listEmployees } from "@/lib/data/employees";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/components/ui/cn";
import { InlineManagerSelect } from "./inline-manager-select";

export const metadata: Metadata = { title: "Manager assignment" };

export default async function ManagerAssignmentPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireRole("admin");
  const { show } = await searchParams;
  const [telecallers, managers] = await Promise.all([
    listEmployees({ role: "telecaller", status: "active" }),
    listActiveByRole("sales_manager"),
  ]);
  const unassignedCount = telecallers.filter((t) => !t.manager_id).length;
  const rows = show === "unassigned" ? telecallers.filter((t) => !t.manager_id) : telecallers;

  return (
    <>
      <PageHeader
        title="Manager assignment"
        description="Who each active Telecaller reports to. Team moves update this automatically; set it here for exceptions."
      />
      <div className="mb-4 flex gap-2">
        {[["all", `All (${telecallers.length})`], ["unassigned", `Without a manager (${unassignedCount})`]].map(([key, label]) => {
          const active = (show ?? "all") === key;
          return (
            <Link
              key={key}
              href={key === "all" ? "/admin/manager-assignment" : "/admin/manager-assignment?show=unassigned"}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm", active ? "border-pay bg-pay text-white" : "border-line bg-white hover:border-pay/40")}
            >
              {label}
            </Link>
          );
        })}
      </div>
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={GitBranch} title={show === "unassigned" ? "Everyone has a manager" : "No active Telecallers"}>
            {show === "unassigned" ? "Every active Telecaller has a reporting manager." : "Add Telecallers from Employees."}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((t) => (
              <li key={t.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_minmax(0,320px)] sm:items-center">
                <div className="min-w-0">
                  <Link href={`/admin/employees/${t.id}`} className="font-medium text-ink hover:text-pay">{t.full_name}</Link>
                  <p className="text-sm text-slate">{t.team_name ?? "Not in a team"}</p>
                </div>
                <InlineManagerSelect telecallerId={t.id} managerId={t.manager_id} managers={managers} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
