export const ROLES = ["admin", "sales_manager", "telecaller"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  sales_manager: "Sales Manager",
  telecaller: "Telecaller",
};

export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  sales_manager: "/manager",
  telecaller: "/telecaller",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
