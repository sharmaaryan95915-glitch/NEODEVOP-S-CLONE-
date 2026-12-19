/** An error whose message is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

const DUPLICATE: Record<string, [string, string]> = {
  profiles_mobile_unique: ["This mobile number is already registered.", "mobile"],
  teams_name_unique: ["A team with this name already exists.", "name"],
  customers_mobile_unique: ["This customer is already in the CRM.", "mobile"],
  one_active_membership: ["This person was just placed in another team. Refresh and try again.", ""],
  one_active_manager: ["This reporting line was just changed. Refresh and try again.", ""],
};

type ErrorResult = { ok: false; message?: string; fieldErrors?: Record<string, string> };

/** Turns any thrown error into an action result. Unknown errors are logged, not shown. */
export function toActionError(e: unknown, fallback = "Something went wrong. Try again."): ErrorResult {
  if (e instanceof AppError) {
    return e.field ? { ok: false, fieldErrors: { [e.field]: e.message } } : { ok: false, message: e.message };
  }
  const err = e as { code?: string; constraint?: string; message?: string };
  if (err?.code === "23505" && err.constraint && DUPLICATE[err.constraint]) {
    const [msg, field] = DUPLICATE[err.constraint]!;
    return field ? { ok: false, fieldErrors: { [field]: msg } } : { ok: false, message: msg };
  }
  // Business rules raised by database triggers carry a readable message
  if (err?.code === "23514" && err.message && !err.message.includes("violates check constraint")) {
    return { ok: false, message: `${err.message}.` };
  }
  console.error(e);
  return { ok: false, message: fallback };
}
