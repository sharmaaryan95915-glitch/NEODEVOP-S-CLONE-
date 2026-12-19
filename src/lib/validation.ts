import { z } from "zod";
import { normalizeMobile } from "@/lib/auth/identity";
import { ROLES } from "@/lib/roles";
import { CUSTOMER_STATUSES } from "@/lib/customers";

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

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `Keep the ${label} under ${max} characters.`).transform((v) => v || null);

const rating = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .pipe(z.number().int().min(1).max(5).nullable());

const followUpDate = z
  .string()
  .trim()
  .transform((v) => v || null)
  .pipe(z.iso.date({ message: "Pick a valid date." }).nullable());

const customerStage = {
  status: z.enum(CUSTOMER_STATUSES, { message: "Choose a status." }),
  rating,
  next_follow_up: followUpDate,
  note: optionalText(1000, "note"),
};

const needsFollowUpDate = (d: { status: string; next_follow_up: string | null }) =>
  d.status !== "follow_up" || Boolean(d.next_follow_up);
const followUpMessage = { message: "Pick the date to follow up.", path: ["next_follow_up"] };

export const createCustomerSchema = z
  .object({
    full_name: fullName,
    mobile: mobileSchema,
    district: optionalText(80, "district"),
    address: optionalText(500, "address"),
    owner_id: optionalUuid,
    ...customerStage,
  })
  .refine(needsFollowUpDate, followUpMessage);

export const updateCustomerSchema = z.object({
  id: uuid,
  full_name: fullName,
  mobile: mobileSchema,
  district: optionalText(80, "district"),
  address: optionalText(500, "address"),
  owner_id: optionalUuid,
});

export const customerUpdateSchema = z
  .object({ customer_id: uuid, ...customerStage })
  .refine(needsFollowUpDate, followUpMessage);

export const teamManagerSchema = z.object({ team_id: uuid, manager_id: optionalUuid });

/** First message per field, for showing next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
