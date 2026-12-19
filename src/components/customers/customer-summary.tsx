import Link from "next/link";
import { Plus } from "lucide-react";
import type { CustomerStats } from "@/lib/data/customers";
import { CUSTOMER_STATUSES, STATUS_LABEL } from "@/lib/customers";
import { Card, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

/** Customer counts for a dashboard. Numbers link to the filtered customer list. */
export function CustomerSummary({ stats, title, showPeople }: { stats: CustomerStats; title: string; showPeople?: boolean }) {
  return (
    <Card>
      <CardHeader
        title={title}
        description={stats.total === 0 ? "No customers yet." : `${stats.total} ${stats.total === 1 ? "customer" : "customers"} in total.`}
        action={<LinkButton href="/customers/new" size="sm"><Plus className="size-4" aria-hidden />Add customer</LinkButton>}
      />
      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        <DueTile href="/customers?due=today" label="Follow up today" value={stats.due_today} tone="pay" />
        <DueTile href="/customers?due=overdue" label="Overdue" value={stats.overdue} tone={stats.overdue ? "danger" : "pay"} />
      </div>
      <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
        {CUSTOMER_STATUSES.map((s) => (
          <li key={s} className="bg-white">
            <Link href={`/customers?status=${s}`} className="block px-5 py-3 hover:bg-mist/60">
              <span className="block text-sm text-slate">{STATUS_LABEL[s]}</span>
              <span className="tabular block font-display text-xl font-semibold text-ink">{stats.by_status[s]}</span>
            </Link>
          </li>
        ))}
      </ul>
      {showPeople && stats.by_owner.length > 0 && (
        <div className="border-t border-line">
          <table className="w-full text-sm">
            <caption className="px-5 pt-4 text-left font-medium text-ink">By person</caption>
            <thead>
              <tr className="text-left text-slate">
                <th scope="col" className="px-5 py-2 font-normal">Name</th>
                <th scope="col" className="px-2 py-2 text-right font-normal">Total</th>
                <th scope="col" className="px-2 py-2 text-right font-normal">Hot</th>
                <th scope="col" className="px-2 py-2 text-right font-normal">Won</th>
                <th scope="col" className="px-5 py-2 text-right font-normal">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stats.by_owner.slice(0, 10).map((o) => (
                <tr key={o.owner_id}>
                  <td className="max-w-0 truncate px-5 py-2.5">
                    <Link href={`/customers?owner=${o.owner_id}`} className="font-medium text-ink hover:text-pay">{o.owner_name}</Link>
                  </td>
                  <td className="tabular px-2 text-right">{o.total}</td>
                  <td className="tabular px-2 text-right">{o.hot_deal}</td>
                  <td className="tabular px-2 text-right">{o.converted}</td>
                  <td className={cn("tabular px-5 text-right", o.due > 0 && "font-semibold text-warn")}>{o.due}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function DueTile({ href, label, value, tone }: { href: string; label: string; value: number; tone: "pay" | "danger" }) {
  return (
    <Link href={href} className="block bg-white px-5 py-4 hover:bg-mist/60">
      <span className="block text-sm text-slate">{label}</span>
      <span className={cn("tabular block font-display text-3xl font-semibold", tone === "danger" ? "text-danger" : "text-pay")}>{value}</span>
    </Link>
  );
}
