import type { ApiErrorBody } from "./types";

/** `NEXT_PUBLIC_API_MOCK=1` serves canned data from src/lib/api/mock.ts (demo only). */
export const API_MOCK = process.env.NEXT_PUBLIC_API_MOCK === "1";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }

  toBody(): { error: ApiErrorBody } {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export const NETWORK_ERROR_MESSAGE =
  "Could not reach the server. Check your connection and try again.";

const GENERIC =
  "Something went wrong with that request. Check it and try again.";

/** Message safe to show staff for a contract error. */
export function safeMessage(code: string, message: string): string {
  if (code === "PAYLOAD_TOO_LARGE" || code === "VALIDATION_FAILED")
    return GENERIC;
  return message;
}

/** Message safe to show staff. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return safeMessage(e.code, e.message);
  if (e instanceof Error) return e.message;
  return "Something went wrong. Try again.";
}
