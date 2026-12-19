import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { EmployeeRow } from "@/lib/data/types";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { formatMobile } from "@/lib/auth/identity";
import { formatDateTime, initials } from "@/lib/format";

type Props = { employees: EmployeeRow[]; hrefFor?: (e: EmployeeRow) => string | null; showTeam?: boolean };

/** Table on wide screens, tappable cards on phones. */
export function EmployeeList({ employees, hrefFor, showTeam = true }: Props) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-mist/60 text-slate">
            <tr>
              <th scope="col" className="px-5 py-3 font-medium">Name</th>
              <th scope="col" className="px-3 py-3 font-medium">Mobile</th>
              <th scope="col" className="px-3 py-3 font-medium">Role</th>
              {showTeam && <th scope="col" className="px-3 py-3 font-medium">Team</th>}
              <th scope="col" className="px-3 py-3 font-medium">Reports to</th>
              <th scope="col" className="px-3 py-3 font-medium">Status</th>
              <th scope="col" className="px-5 py-3 font-medium">Last sign-in</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {employees.map((e) => {
              const href = hrefFor?.(e) ?? null;
              return (
                <tr key={e.id} className="hover:bg-mist/50">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={e.full_name} />
                      {href ? (
                        <Link href={href} className="font-medium text-ink hover:text-pay">{e.full_name}</Link>
                      ) : (
                        <span className="font-medium text-ink">{e.full_name}</span>
                      )}
                    </span>
                  </td>
                  <td className="tabular whitespace-nowrap px-3 py-3 text-body">{formatMobile(e.mobile)}</td>
                  <td className="px-3 py-3"><RoleBadge role={e.role} /></td>
                  {showTeam && <td className="px-3 py-3 text-body">{e.team_name ?? <span className="text-slate">—</span>}</td>}
                  <td className="px-3 py-3 text-body">{e.manager_name ?? <span className="text-slate">—</span>}</td>
                  <td className="px-3 py-3"><StatusBadge active={e.is_active} /></td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate">{formatDateTime(e.last_login_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {employees.map((e) => {
          const href = hrefFor?.(e) ?? null;
          const body = (
            <>
              <Avatar name={e.full_name} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium text-ink">{e.full_name}</span>
                  {!e.is_active && <StatusBadge active={false} />}
                </span>
                <span className="tabular block text-sm text-slate">{formatMobile(e.mobile)}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate">
                  <RoleBadge role={e.role} />
                  {showTeam && e.team_name && <span>{e.team_name}</span>}
                </span>
              </span>
              {href && <ChevronRight className="size-5 text-slate" aria-hidden />}
            </>
          );
          return (
            <li key={e.id}>
              {href ? (
                <Link href={href} className="flex items-center gap-3 px-4 py-3.5 active:bg-mist">{body}</Link>
              ) : (
                <div className="flex items-center gap-3 px-4 py-3.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      className={
        size === "lg"
          ? "grid size-14 shrink-0 place-items-center rounded-2xl bg-pay-50 font-display text-lg font-semibold text-pay"
          : "grid size-9 shrink-0 place-items-center rounded-full bg-pay-50 font-display text-xs font-semibold text-pay"
      }
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
