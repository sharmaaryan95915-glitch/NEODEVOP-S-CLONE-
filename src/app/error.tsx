"use client";

import { buttonClass } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-[60dvh] place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">This page could not load</h1>
        <p className="mt-2 text-slate">Check your connection and try again. If it keeps happening, tell your Admin.</p>
        <button onClick={reset} className={buttonClass("primary", "md", "mt-6")}>Try again</button>
      </div>
    </main>
  );
}
