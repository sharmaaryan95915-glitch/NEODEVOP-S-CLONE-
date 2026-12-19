"use client";

import { useActionState, useMemo, useState } from "react";
import { Search, UserMinus, UserPlus } from "lucide-react";
import { assignTeamMembers, moveEmployeeToTeam } from "@/app/actions/teams";
import { initialActionState, type ActionState } from "@/lib/action-state";
import type { EmployeeRow } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { cn } from "@/components/ui/cn";

export function AddMembersButton({ teamId, teamName, candidates, disabled }: { teamId: string; teamName: string; candidates: EmployeeRow[]; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await assignTeamMembers(prev, fd);
    if (result.ok) { setOpen(false); setSelected(new Set()); }
    return result;
  }, initialActionState);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? candidates.filter((c) => c.full_name.toLowerCase().includes(q) || c.mobile.includes(q)) : candidates;
  }, [candidates, query]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });

  return (
    <>
      {!open && <FormMessage state={state} className="mb-3" />}
      <Button onClick={() => setOpen(true)} disabled={disabled} size="sm">
        <UserPlus className="size-4" aria-hidden />
        Add Telecallers
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Add to ${teamName}`} description="Telecallers already in another team are transferred. Their history is kept.">
        <form action={action} className="space-y-4">
          <input type="hidden" name="team_id" value={teamId} />
          {!state.ok && <FormMessage state={state} />}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
            <Input name="filter" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by name or mobile" className="pl-10" aria-label="Filter Telecallers" />
          </div>
          <ul className="max-h-[50dvh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate">No active Telecallers to add.</li>}
            {shown.map((c) => (
              <li key={c.id}>
                <label className={cn("flex cursor-pointer items-center gap-3 px-4 py-3", selected.has(c.id) && "bg-pay-50")}>
                  <input
                    type="checkbox"
                    name="profile_ids"
                    value={c.id}
                    checked={selected.has(c.id)}
                    onChange={() => toggle(c.id)}
                    className="size-5 rounded accent-pay"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{c.full_name}</span>
                    <span className="block text-xs text-slate">{c.team_name ? `Currently in ${c.team_name}` : "Not in a team"}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-slate">{selected.size} selected</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <SubmitButton disabled={selected.size === 0} pendingText="Adding…">Add to team</SubmitButton>
            </div>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function RemoveMemberButton({ profileId, name }: { profileId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await moveEmployeeToTeam(prev, fd);
    if (result.ok) setOpen(false);
    return result;
  }, initialActionState);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-lg text-slate hover:bg-danger-50 hover:text-danger" aria-label={`Remove ${name} from team`}>
        <UserMinus className="size-4" />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Remove ${name}?`} description="They leave this team but keep their reporting manager. You can place them in another team later.">
        <form action={action} className="space-y-4">
          <input type="hidden" name="profile_id" value={profileId} />
          <input type="hidden" name="team_id" value="" />
          <FormMessage state={state} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <SubmitButton variant="danger" pendingText="Removing…">Remove from team</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
