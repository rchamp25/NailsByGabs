/**
 * Limits shared by the forms, Server Actions and migration 019 (owner decisions
 * 2026-10-28, AGENTS.md §2.8). The database enforces the same numbers, because
 * the public API can be called without going through these forms.
 */
export const BOOKING_NOTES_MAX = 500;
export const FULL_NAME_MAX = 60;
/** Upcoming appointments a client can hold at once (site bookings only). */
export const MAX_UPCOMING_BOOKINGS = 3;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_RULE_TEXT =
  "At least 8 characters, including one special character (like ! ? # or @).";

/**
 * Policy for NEW passwords (sign-up and password changes). Sign-in never checks
 * it, so existing shorter passwords keep working (grandfathered).
 */
export function passwordPolicyError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return "Password must include at least one special character (like ! ? # or @).";
  }
  return null;
}
