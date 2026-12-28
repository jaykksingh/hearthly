import { describe, expect, it } from "vitest";
import { attemptsHint, toSignInError } from "./signInErrors";

describe("toSignInError", () => {
  it("maps contract codes to staff-facing messages", () => {
    expect(
      toSignInError({
        status: 401,
        code: "INVALID_CREDENTIALS",
        message: "x",
        details: { attempts_left: 1 },
      }),
    ).toEqual({
      code: "INVALID_CREDENTIALS",
      message: "Wrong email or password.",
      attemptsLeft: 1,
    });
    expect(
      toSignInError({
        status: 423,
        code: "ACCOUNT_LOCKED",
        message: "x",
        details: { locked_until: "2026-11-12T10:15:00Z" },
      }),
    ).toMatchObject({ lockedUntil: "2026-11-12T10:15:00Z" });
    expect(
      toSignInError({ status: 403, code: "NOT_ADMIN", message: "x" }).message,
    ).toMatch(/admin access/);
    expect(toSignInError(new Error("boom")).code).toBe("UNKNOWN");
  });

  it("pluralises the tries-left hint", () => {
    expect(attemptsHint(1)).toContain("1 try left");
    expect(attemptsHint(3)).toContain("3 tries left");
    expect(attemptsHint(undefined)).toBe("");
  });
});
