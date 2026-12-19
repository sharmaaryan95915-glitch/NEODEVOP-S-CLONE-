import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";

/** Placeholder for modules scheduled after Phase 1. Shows no data. */
export function PlannedModule({ title, icon: Icon, purpose }: { title: string; icon: LucideIcon; purpose: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Card className="flex flex-col items-center px-6 py-16 text-center">
        <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-serve-50 text-[#0b7894]">
          <Icon className="size-7" aria-hidden />
        </span>
        <h2 className="text-lg font-semibold">Arrives in Phase 2</h2>
        <p className="mt-2 max-w-md text-slate">{purpose}</p>
      </Card>
    </>
  );
}
