import { Star } from "lucide-react";
import { cn } from "@/components/ui/cn";

/** Read-only star rating (1-5). */
export function Stars({ value, size = "sm" }: { value: number | null; size?: "sm" | "md" }) {
  if (!value) return <span className="text-xs text-slate">Not rated</span>;
  const cls = size === "sm" ? "size-3.5" : "size-5";
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn(cls, n <= value ? "fill-[#f5a524] text-[#f5a524]" : "text-line")} aria-hidden />
      ))}
    </span>
  );
}
