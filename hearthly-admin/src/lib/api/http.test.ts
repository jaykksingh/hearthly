import { describe, expect, it } from "vitest";
import { ApiError, errorMessage, safeMessage } from "./http";

describe("error helpers", () => {
  it("hides raw validation and size messages from staff", () => {
    expect(
      safeMessage("VALIDATION_FAILED", "Unexpected token < in JSON"),
    ).not.toMatch(/token/);
    expect(
      errorMessage(new ApiError(413, "PAYLOAD_TOO_LARGE", "raw")),
    ).not.toBe("raw");
    expect(errorMessage(new ApiError(409, "APPROVAL_BLOCKED", "Blocked"))).toBe(
      "Blocked",
    );
  });

  it("serialises to the contract's error shape", () => {
    expect(
      new ApiError(401, "INVALID_CREDENTIALS", "Wrong", {
        attempts_left: 2,
      }).toBody(),
    ).toEqual({
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Wrong",
        details: { attempts_left: 2 },
      },
    });
    expect(new ApiError(404, "NOT_FOUND", "x").toBody()).toEqual({
      error: { code: "NOT_FOUND", message: "x" },
    });
  });
});
