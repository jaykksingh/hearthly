import type { ApiErrorData } from "@/store/api";
import { isApiErrorData } from "@/store/api";

export interface SignInError {
  code: string;
  message: string;
  attemptsLeft?: number;
  lockedUntil?: string;
}

/** Staff-facing message for a sign-in failure (ADM-AUTH-01, A01 states). */
export function toSignInError(e: ApiErrorData | unknown): SignInError {
  if (!isApiErrorData(e)) {
    return { code: "UNKNOWN", message: "Could not sign in. Try again." };
  }
  const d = e.details ?? {};
  const attemptsLeft =
    typeof d.attempts_left === "number" ? d.attempts_left : undefined;
  const lockedUntil =
    typeof d.locked_until === "string" ? d.locked_until : undefined;
  switch (e.code) {
    case "INVALID_CREDENTIALS":
      return {
        code: e.code,
        message: "Wrong email or password.",
        attemptsLeft,
      };
    case "ACCOUNT_LOCKED":
      return {
        code: e.code,
        message: "Too many wrong passwords. Sign-in is locked for 15 minutes.",
        lockedUntil,
      };
    case "NOT_ADMIN":
      return {
        code: e.code,
        message: "This account does not have admin access.",
      };
    case "RATE_LIMITED": {
      const wait =
        typeof d.retry_after_s === "number" ? Math.max(1, d.retry_after_s) : 60;
      return {
        code: e.code,
        message:
          "Too many sign-in attempts. For security, sign-in is paused; you can try again when the timer on the button runs out.",
        // Continue counts down and stays disabled until then.
        lockedUntil: new Date(Date.now() + wait * 1000).toISOString(),
      };
    }
    case "CONFIG_ERROR":
      return { code: e.code, message: e.message };
    case "VALIDATION_FAILED":
      return {
        code: e.code,
        message: "Enter a valid work email and password.",
      };
    default:
      return {
        code: e.code,
        message: e.message || "Could not sign in. Try again.",
      };
  }
}

/** " 3 tries left before sign-in locks for 15 minutes." */
export function attemptsHint(left: number | undefined): string {
  if (left === undefined) return "";
  return ` ${left} ${left === 1 ? "try" : "tries"} left before sign-in locks for 15 minutes.`;
}
