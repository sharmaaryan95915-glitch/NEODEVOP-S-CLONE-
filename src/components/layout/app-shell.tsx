"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X, LogOut, KeyRound } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/components/ui/cn";
import { logout } from "@/app/actions/auth";
import { initials } from "@/lib/format";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { NAV, isActive, type NavItem } from "./nav-config";

type Props = { role: Role; name: string; children: ReactNode };

export function AppShell({ role, name, children }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV[role];
  const mobileItems = items.filter((i) => i.mobile);

  // Close the drawer whenever the route changes
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <div className="min-h-dvh lg:pl-[264px]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col bg-ink lg:flex">
        <SidebarContent items={items} pathname={pathname} role={role} name={name} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
        <Link href={items[0]!.href} aria-label="Home">
          <Logo size={30} />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-xl text-ink hover:bg-mist"
          aria-label="Open menu"
          aria-expanded={open}
        >
          <Menu className="size-6" />
        </button>
      </header>

      {/* Mobile drawer */}
      <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "" : "pointer-events-none")} aria-hidden={!open}>
        <div
          className={cn("absolute inset-0 bg-ink/50 transition-opacity", open ? "opacity-100" : "opacity-0")}
          onClick={() => setOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-[84%] max-w-[300px] flex-col bg-ink transition-transform duration-200",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-4 grid size-9 place-items-center rounded-lg text-white/70 hover:bg-white/10"
            aria-label="Close menu"
            tabIndex={open ? 0 : -1}
          >
            <X className="size-5" />
          </button>
          <SidebarContent items={items} pathname={pathname} role={role} name={name} />
        </aside>
      </div>

      <main className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>

      {/* Android-style bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Primary"
      >
        <ul className="flex">
          {mobileItems.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-pay" : "text-slate")}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-pay-50")}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {item.label.replace("Reporting ", "")}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function SidebarContent({ items, pathname, role, name }: { items: NavItem[]; pathname: string; role: Role; name: string }) {
  return (
    <>
      <div className="px-5 pb-4 pt-5">
        <Logo tone="light" size={34} />
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Main">
        <ul className="space-y-0.5">
          {items.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex h-11 items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors",
                    active ? "bg-white/10 font-medium text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
                  )}
                >
                  {active && <span className="absolute left-0 top-2.5 h-6 w-1 -translate-x-3 rounded-r-full bg-serve" aria-hidden />}
                  <Icon className={cn("size-[18px]", active ? "text-serve" : "")} aria-hidden />
                  <span className="flex-1">{item.label}</span>
                  {item.soon && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/60">Phase 2</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link href="/account" className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5">
          <span className="grid size-9 place-items-center rounded-full bg-pay font-display text-sm font-semibold text-white">
            {initials(name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">{name}</span>
            <span className="block text-xs text-serve">{ROLE_LABEL[role]}</span>
          </span>
          <KeyRound className="size-4 text-white/50" aria-label="Account and password" />
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="mt-1 flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-white/70 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-[18px]" aria-hidden />
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}
