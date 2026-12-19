import { Logo } from "@/components/brand/logo";

/** Split layout: brand panel (desktop) beside the form. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink lg:block">
        <LinkMotif />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo tone="light" size={44} />
          <div className="max-w-md">
            <p className="font-display text-[40px] font-semibold leading-[1.1] text-white">
              Every partner, every call, one connected team.
            </p>
            <p className="mt-4 text-lg text-white/70">
              The LDP workspace for Pay&amp;Serve Admins, Sales Managers and Telecallers.
            </p>
          </div>
          <p className="text-sm text-white/50">Access is by invitation from your Admin.</p>
        </div>
      </aside>
      <main className="flex flex-col bg-white">
        <div className="relative overflow-hidden bg-ink px-6 pb-10 pt-8 lg:hidden">
          <LinkMotif compact />
          <div className="relative">
            <Logo tone="light" size={40} />
            <p className="mt-6 font-display text-2xl font-semibold text-white">Welcome back</p>
            <p className="mt-1 text-white/70">Sign in to your LDP workspace.</p>
          </div>
        </div>
        <div className="flex flex-1 items-start justify-center px-6 py-8 lg:items-center lg:py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** The two interlocking links of the logo, drawn as large outlines. */
function LinkMotif({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 600"
      className={compact ? "absolute -right-24 -top-16 h-[340px] w-[340px] opacity-60" : "absolute -right-40 top-1/2 h-[820px] w-[820px] -translate-y-1/2"}
      fill="none"
    >
      <g transform="rotate(12 300 300)" strokeWidth="46" strokeLinecap="round">
        <path d="M150 330 V170 a70 70 0 0 1 70 -70 h170 a70 70 0 0 1 70 70 v120 a70 70 0 0 1 -70 70 h-80" stroke="#2cc8ee" strokeOpacity="0.9" />
        <path d="M450 270 v160 a70 70 0 0 1 -70 70 H210 a70 70 0 0 1 -70 -70 V310 a70 70 0 0 1 70 -70 h80" stroke="#2e6ff5" />
      </g>
    </svg>
  );
}
