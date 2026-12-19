"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/components/ui/cn";

const WORDS = ["", "Cold", "Low interest", "Some interest", "Good prospect", "Very hot"];

/** 1-5 star picker that posts as `name`. Tap the same star again to clear it. */
export function StarInput({ name = "rating", defaultValue = null }: { name?: string; defaultValue?: number | null }) {
  const [value, setValue] = useState<number | null>(defaultValue);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input type="hidden" name={name} value={value ?? ""} />
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setValue(value === n ? null : n)}
            className="grid size-11 place-items-center rounded-xl transition-colors hover:bg-warn-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-serve/30"
          >
            <Star className={cn("size-7", value && n <= value ? "fill-[#f5a524] text-[#f5a524]" : "text-[#c9d3e3]")} aria-hidden />
          </button>
        ))}
      </div>
      <span className="text-sm text-slate">{value ? WORDS[value] : "Tap to rate"}</span>
    </div>
  );
}
