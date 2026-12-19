import Image from "next/image";

type Props = { size?: number; withWordmark?: boolean; tone?: "light" | "dark"; className?: string };

export function Logo({ size = 36, withWordmark = true, tone = "dark", className = "" }: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Image src="/brand/logo-192.png" alt="" width={size} height={size} priority />
      {withWordmark && (
        <span className="leading-tight">
          <span className={`block font-display text-[15px] font-semibold ${tone === "light" ? "text-white" : "text-ink"}`}>
            Pay&amp;Serve
          </span>
          <span className={`block text-xs ${tone === "light" ? "text-serve" : "text-slate"}`}>LDP CRM</span>
        </span>
      )}
      <span className="sr-only">Pay&amp;Serve LDP CRM</span>
    </span>
  );
}
