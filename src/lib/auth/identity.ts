import { serverEnv } from "@/lib/env";

/**
 * Accepts the ways people type an Indian mobile number (+91 98765 43210,
 * 098765-43210, 9876543210) and returns the bare 10 digits, or null.
 */
export function normalizeMobile(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Internal Supabase Auth login address for a mobile number. */
export function loginEmailFor(mobile: string): string {
  return `m${mobile}@${serverEnv.authEmailDomain()}`;
}

export function formatMobile(mobile: string): string {
  return mobile.length === 10 ? `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}` : mobile;
}
