type DbError = { code?: string; message?: string } | null | undefined;

const CONSTRAINT_MESSAGES: Record<string, string> = {
  profiles_mobile_unique: "This mobile number is already registered to another employee.",
  profiles_mobile_format: "Enter a valid 10-digit Indian mobile number.",
  profiles_full_name_len: "Full name must be between 2 and 120 characters.",
  teams_name_unique: "A team with this name already exists.",
  teams_name_len: "Team name must be between 2 and 80 characters.",
  teams_description_len: "Description can be at most 500 characters.",
};

/** Turns a database error into a message that is safe to show to the user. */
export function friendlyDbError(error: DbError, fallback = "Something went wrong. Try again."): string {
  if (!error) return fallback;
  const msg = error.message ?? "";
  for (const [constraint, text] of Object.entries(CONSTRAINT_MESSAGES)) {
    if (msg.includes(constraint)) return text;
  }
  // Messages raised by our own functions (check_violation, permission, not found)
  if (["23514", "42501", "P0002", "23505"].includes(error.code ?? "") && msg && !msg.includes("violates")) {
    return msg;
  }
  console.error("Database error:", error);
  return fallback;
}
