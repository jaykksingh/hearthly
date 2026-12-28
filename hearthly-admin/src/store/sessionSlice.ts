import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

/**
 * Why the current session can no longer be used. SessionWatcher signs the browser out
 * (except for mfa), goes to the sign-in page once, and the page explains the reason:
 * - session_limit:   the session reached its time limit (`hours`, e.g. 12)
 * - session_revoked: signed out everywhere by an administrator (`because`, e.g. mfa_reset)
 * - expired:         the session is no longer valid (expired, signed out elsewhere)
 * - forbidden:       the person is no longer admin staff
 * - mfa:             the two-step code step has not been passed
 * - signed_out:      the person pressed "Sign out"
 */
export type SessionEndReason =
  | "session_limit"
  | "session_revoked"
  | "expired"
  | "forbidden"
  | "mfa"
  | "signed_out";

export interface SessionEnd {
  reason: SessionEndReason;
  hours?: number;
  because?: string;
}

const sessionSlice = createSlice({
  name: "session",
  initialState: { ended: null as SessionEnd | null },
  reducers: {
    sessionEnded(state, action: PayloadAction<SessionEndReason | SessionEnd>) {
      // The first reason wins; later failing requests add nothing.
      const end =
        typeof action.payload === "string"
          ? { reason: action.payload }
          : action.payload;
      state.ended ??= end;
    },
    sessionHandled(state) {
      state.ended = null;
    },
  },
});

export const { sessionEnded, sessionHandled } = sessionSlice.actions;
export const sessionReducer = sessionSlice.reducer;

/** The sign-in page URL that explains a session end. */
export function signInUrlFor(end: SessionEnd): string {
  if (end.reason === "mfa") return "/login/verify";
  if (end.reason === "signed_out") return "/login?error=signed_out";
  const params = new URLSearchParams({ error: end.reason });
  if (end.hours) params.set("hours", String(end.hours));
  if (end.because) params.set("because", end.because);
  return `/login?${params}`;
}
