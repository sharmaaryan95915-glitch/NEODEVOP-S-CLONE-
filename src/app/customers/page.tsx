import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search, UserRoundSearch } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { assignableOwners, customerStats, listCustomers, type CustomerFilters } from "@/lib/data/customers";
import { CUSTOMER_STATUSES, STATUS_LABEL } from "@/lib/customers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/components/ui/cn";
import { CustomerList } from "@/components/customers/customer-list";

export const metadata: Metadata = { title: "Customers" };

type Search = CustomerFilters;

function chipHref(current: Search, patch: Partial<Search>) {
  const next = { ...current, ...patch };
  const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  return qs ? `/customers?${qs}` : "/customers";
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const me = await requireProfile();
  const sp = await searchParams;
  const [customers, stats, owners] = await Promise.all([listCustomers(sp), customerStats(), assignableOwners()]);
  const seesOthers = me.role !== "telecaller";
  const filtered = Boolean(sp.q || sp.status || sp.rating || sp.owner || sp.due);

  const chips: { label: string; patch: Partial<Search>; active: boolean; count?: number }[] = [
    { label: "All", patch: { status: undefined, due: undefined }, active: !sp.status && !sp.due, count: stats.total },
    { label: "Due today", patch: { due: "today", status: undefined }, active: sp.due === "today", count: stats.due_today },
    { label: "Overdue", patch: { due: "overdue", status: undefined }, active: sp.due === "overdue", count: stats.overdue },
    ...CUSTOMER_STATUSES.map((s) => ({
      label: STATUS_LABEL[s], patch: { status: s, due: undefined }, active: sp.status === s, count: stats.by_status[s],
    })),
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description={
          me.role === "telecaller"
            ? "Everyone you are calling. Follow-ups due today come first."
            : me.role === "sales_manager"
              ? "Your customers and your Telecallers' customers."
              : "Every customer in the CRM."
        }
        actions={<LinkButton href="/customers/new"><Plus className="size-4" aria-hidden />Add customer</LinkButton>}
      />

      <Card>
        <form className="grid gap-3 border-b border-line p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:p-5" role="search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
            <Input name="q" defaultValue={sp.q} placeholder="Name, mobile or district" className="pl-10" aria-label="Search customers" />
          </div>
          <div className={cn("grid gap-3", seesOthers ? "grid-cols-2" : "grid-cols-1")}>
            <Select name="rating" defaultValue={sp.rating ?? ""} aria-label="Minimum rating">
              <option value="">Any rating</option>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n === 5 ? "5 stars" : `${n}+ stars`}</option>)}
            </Select>
            {seesOthers && (
              <Select name="owner" defaultValue={sp.owner ?? ""} aria-label="Assigned to">
                <option value="">Everyone</option>
                <option value={me.id}>Me</option>
                {owners.filter((o) => o.id !== me.id).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </Select>
            )}
          </div>
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          {sp.due && <input type="hidden" name="due" value={sp.due} />}
          <button type="submit" className={buttonClass("secondary")}>Search</button>
          {filtered && <Link href="/customers" className={buttonClass("ghost")}>Clear</Link>}
        </form>

        <nav className="flex gap-2 overflow-x-auto border-b border-line px-4 py-3 sm:px-5" aria-label="Filter by stage">
          {chips.map((c) => (
            <Link
              key={c.label}
              href={chipHref(sp, c.patch)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm",
                c.active ? "border-pay bg-pay text-white" : "border-line bg-white text-ink hover:border-pay/40",
              )}
              aria-current={c.active ? "page" : undefined}
            >
              {c.label}
              {c.count !== undefined && <span className={cn("tabular text-xs", c.active ? "text-white/80" : "text-slate")}>{c.count}</span>}
            </Link>
          ))}
        </nav>

        <p className="px-4 pt-3 text-sm text-slate sm:px-5">{customers.length} {customers.length === 1 ? "customer" : "customers"}</p>
        {customers.length === 0 ? (
          <EmptyState
            icon={UserRoundSearch}
            title={filtered ? "No customers match" : "No customers yet"}
            action={!filtered && <LinkButton href="/customers/new"><Plus className="size-4" aria-hidden />Add your first customer</LinkButton>}
          >
            {filtered ? "Try another search or clear the filters." : "Add each person you call, with their stage and a star rating."}
          </EmptyState>
        ) : (
          <CustomerList customers={customers} showOwner={seesOthers} />
        )}
      </Card>
    </>
  );
}
