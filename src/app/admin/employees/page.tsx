import type { Metadata } from "next";
import Link from "next/link";
import { Search, UserPlus, Users } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { listEmployees } from "@/lib/data/employees";
import { teamOptions } from "@/lib/data/teams";
import { ROLES, ROLE_LABEL } from "@/lib/roles";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { EmployeeList } from "@/components/employees/employee-list";
import { cn } from "@/components/ui/cn";

export const metadata: Metadata = { title: "Employees" };

type SP = { q?: string; role?: string; status?: string; team?: string };

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const [employees, teams] = await Promise.all([listEmployees(sp), teamOptions()]);
  const filtered = Boolean(sp.q || sp.role || sp.status || sp.team);

  const chip = (role?: string) => {
    const params = new URLSearchParams();
    if (sp.q) params.set("q", sp.q);
    if (sp.status) params.set("status", sp.status);
    if (sp.team) params.set("team", sp.team);
    if (role) params.set("role", role);
    const qs = params.toString();
    return qs ? `/admin/employees?${qs}` : "/admin/employees";
  };

  return (
    <>
      <PageHeader
        title="Employees"
        description="Everyone with access to the CRM. Only Admins can add or change accounts."
        actions={<LinkButton href="/admin/employees/new"><UserPlus className="size-4" />Add employee</LinkButton>}
      />

      <Card>
        <form className="grid grid-cols-2 gap-3 border-b border-line p-4 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
          {sp.role && <input type="hidden" name="role" value={sp.role} />}
          <div className="relative col-span-2 sm:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
            <Input name="q" defaultValue={sp.q} placeholder="Search by name or mobile" className="pl-10" aria-label="Search employees" />
          </div>
          <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className="sm:w-40">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          <Select name="team" defaultValue={sp.team ?? ""} aria-label="Team" className="sm:w-48">
            <option value="">Any team</option>
            <option value="none">No team</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
          <button type="submit" className={buttonClass("secondary", "md", "col-span-2 sm:col-span-1")}>Search</button>
        </form>

        <nav aria-label="Filter by role" className="flex gap-2 overflow-x-auto border-b border-line px-4 py-3">
          {[undefined, ...ROLES].map((r) => {
            const active = (sp.role ?? undefined) === r;
            return (
              <Link
                key={r ?? "all"}
                href={chip(r)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-sm",
                  active ? "border-pay bg-pay text-white" : "border-line bg-white text-body hover:border-pay/40",
                )}
              >
                {r ? ROLE_LABEL[r] : "All roles"}
              </Link>
            );
          })}
        </nav>

        <p className="px-5 pt-3 text-sm text-slate" aria-live="polite">
          {employees.length} {employees.length === 1 ? "employee" : "employees"}
          {filtered && <Link href="/admin/employees" className="ml-3 font-medium text-pay hover:underline">Clear filters</Link>}
        </p>

        {employees.length === 0 ? (
          <EmptyState
            icon={Users}
            title={filtered ? "No employees match" : "No employees yet"}
            action={!filtered && <LinkButton href="/admin/employees/new" size="sm">Add the first employee</LinkButton>}
          >
            {filtered ? "Try a different name, mobile number or filter." : "Add Sales Managers and Telecallers to give them access."}
          </EmptyState>
        ) : (
          <div className="pt-2">
            <EmployeeList employees={employees} hrefFor={(e) => `/admin/employees/${e.id}`} />
          </div>
        )}
      </Card>
    </>
  );
}
