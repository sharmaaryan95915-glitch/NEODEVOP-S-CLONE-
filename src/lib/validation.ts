import { z } from "zod";
import { normalizeMobile } from "@/lib/auth/identity";
import { ROLES } from "@/lib/roles";

const uuid = z.uuid({ message: "Invalid selection." });
const optionalUuid = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(uuid.nullable());

export const mobileSchema = z
  .string({ message: "Enter a mobile number." })
  .transform((v, ctx) => {
    const m = normalizeMobile(v);
    if (!m) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number." });
      return z.NEVER;
    }
    return m;
  });

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/\d/, "Include at least one number.");

const fullName = z
  .string()
  .trim()
  .min(2, "Enter the full name.")
  .max(120, "Keep the name under 120 characters.");

export const loginSchema = z.object({
  mobile: mobileSchema,
  password: z.string().min(1, "Enter your password."),
});

export const createEmployeeSchema = z
  .object({
    full_name: fullName,
    mobile: mobileSchema,
    role: z.enum(ROLES, { message: "Choose a role." }),
    password: passwordSchema,
    team_id: optionalUuid,
    manager_id: optionalUuid,
  })
  .refine((d) => d.role === "telecaller" || (!d.team_id && !d.manager_id), {
    message: "Only Telecallers get a team and reporting manager here.",
    path: ["role"],
  });

export const updateEmployeeSchema = z.object({
  id: uuid,
  full_name: fullName,
  mobile: mobileSchema,
  role: z.enum(ROLES, { message: "Choose a role." }),
});

export const resetPasswordSchema = z
  .object({ id: uuid, password: passwordSchema, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password."), password: passwordSchema, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match.", path: ["confirm"] })
  .refine((d) => d.password !== d.current, { message: "Choose a password you have not used here.", path: ["password"] });

export const teamSchema = z.object({
  name: z.string().trim().min(2, "Enter a team name.").max(80, "Keep the name under 80 characters."),
  description: z.string().trim().max(500, "Keep the description under 500 characters.").optional().default(""),
  manager_id: optionalUuid,
});

export const updateTeamSchema = teamSchema.extend({
  id: uuid,
  is_active: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const assignMembersSchema = z.object({
  team_id: uuid,
  profile_ids: z.array(uuid).min(1, "Select at least one Telecaller."),
});

export const setManagerSchema = z.object({
  telecaller_id: uuid,
  manager_id: optionalUuid,
});

/** First message per field, for showing next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
