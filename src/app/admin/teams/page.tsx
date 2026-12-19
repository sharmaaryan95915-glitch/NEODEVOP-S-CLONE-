import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search, UsersRound } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { listTeams } from "@/lib/data/teams";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireRole("admin");
  const { q } = await searchParams;
  const teams = await listTeams({ q });

  return (
    <>
      <PageHeader
        title="Teams"
        description="Each team has one Sales Manager and any number of Telecallers."
        actions={<LinkButton href="/admin/teams/new"><Plus className="size-4" />New team</LinkButton>}
      />
      <Card>
        <form className="flex gap-3 border-b border-line p-4" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
            <Input name="q" defaultValue={q} placeholder="Search teams" className="pl-10" aria-label="Search teams" />
          </div>
          <button type="submit" className={buttonClass("secondary")}>Search</button>
        </form>
        {teams.length === 0 ? (
          <EmptyState icon={UsersRound} title={q ? "No teams match" : "No teams yet"} action={!q && <LinkButton href="/admin/teams/new" size="sm">Create a team</LinkButton>}>
            {q ? "Try another name." : "Teams group Telecallers under a Sales Manager."}
          </EmptyState>
        ) : (
          <ul className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
            {teams.map((t) => (
              <li key={t.id} className="bg-white">
                <Link href={`/admin/teams/${t.id}`} className="block h-full p-5 hover:bg-mist/60">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-base font-semibold">{t.name}</h2>
                    {!t.is_active && <Badge tone="red">Inactive</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-2 min-h-10 text-sm text-slate">{t.description || "No description"}</p>
                  <div className="mt-4 flex items-end justify-between">
                    <div className="text-sm">
                      <p className="text-slate">Manager</p>
                      <p className={t.manager_name ? "font-medium text-ink" : "font-medium text-warn"}>{t.manager_name ?? "Not assigned"}</p>
                    </div>
                    <p className="tabular text-right">
                      <span className="block font-display text-2xl font-semibold text-ink">{t.member_count}</span>
                      <span className="block text-xs text-slate">Telecallers</span>
                    </p>
                  </div>
                  <p className="mt-3 text-xs text-slate">Created {formatDate(t.created_at)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
