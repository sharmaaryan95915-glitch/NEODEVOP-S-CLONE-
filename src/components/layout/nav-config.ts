import {
  LayoutDashboard, Users, UsersRound, GitBranch, Network, CalendarClock, Layers, Settings, UserRound, History, Contact,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/roles";

export type NavItem = { href: string; label: string; short?: string; icon: LucideIcon; exact?: boolean; soon?: boolean; mobile?: boolean };

export const NAV: Record<Role, NavItem[]> = {
  admin: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true, mobile: true },
    { href: "/customers", label: "Customers", icon: Contact, mobile: true },
    { href: "/admin/employees", label: "Employees", icon: Users, mobile: true },
    { href: "/admin/teams", label: "Teams", icon: UsersRound, mobile: true },
    { href: "/admin/manager-assignment", label: "Manager assignment", icon: GitBranch },
    { href: "/admin/hierarchy", label: "Reporting hierarchy", short: "Hierarchy", icon: Network },
    { href: "/admin/activity", label: "Activity log", icon: History },
    { href: "/admin/meeting-sessions", label: "Meeting sessions", icon: CalendarClock, soon: true },
    { href: "/admin/ldp-models", label: "LDP models", icon: Layers, soon: true },
    { href: "/admin/settings", label: "System settings", icon: Settings, soon: true },
  ],
  sales_manager: [
    { href: "/manager", label: "Dashboard", icon: LayoutDashboard, exact: true, mobile: true },
    { href: "/customers", label: "Customers", icon: Contact, mobile: true },
    { href: "/manager/team", label: "My team", icon: UsersRound, mobile: true },
    { href: "/account", label: "My profile", short: "Profile", icon: UserRound, mobile: true },
  ],
  telecaller: [
    { href: "/telecaller", label: "Dashboard", icon: LayoutDashboard, exact: true, mobile: true },
    { href: "/customers", label: "Customers", icon: Contact, mobile: true },
    { href: "/account", label: "My profile", short: "Profile", icon: UserRound, mobile: true },
  ],
};

export function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
