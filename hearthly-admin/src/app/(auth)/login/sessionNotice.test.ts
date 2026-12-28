import { describe, expect, it } from "vitest";
import { sessionNotice } from "./sessionNotice";

const notice = (q: string) => sessionNotice(new URLSearchParams(q));

describe("sessionNotice (why the console signed you out)", () => {
  it("uses the configured session length, not a hard-coded 12", () => {
    expect(notice("error=session_limit&hours=10")?.body).toContain(
      "admin sessions last 10 hours from sign-in",
    );
    expect(notice("error=session_limit&hours=8.5")?.body).toContain(
      "8.5 hours",
    );
  });

  it("ignores a missing or odd hours value instead of showing it", () => {
    for (const q of [
      "error=session_limit",
      "error=session_limit&hours=abc",
      "error=session_limit&hours=-3",
      "error=session_limit&hours=100000",
    ]) {
      const n = notice(q);
      expect(n?.title).toBe("Your session has ended");
      expect(n?.body).toContain("a fixed time from sign-in");
    }
  });

  it("explains each reason differently", () => {
    const titles = [
      "error=session_limit&hours=12",
      "error=session_revoked&because=mfa_reset",
      "error=session_revoked&because=signed_out",
      "error=session_revoked&because=role_changed",
      "error=session_revoked",
      "error=expired",
      "error=forbidden",
      "error=signed_out",
    ].map((q) => `${notice(q)?.title}: ${notice(q)?.body}`);
    expect(new Set(titles).size).toBe(titles.length);
    expect(notice("error=session_revoked&because=mfa_reset")?.body).toMatch(
      /set up your authenticator app/,
    );
    expect(notice("error=session_revoked&because=role_changed")?.body).toMatch(
      /changed your role/,
    );
  });

  it("shows nothing without a known reason", () => {
    expect(notice("")).toBeNull();
    expect(notice("error=<script>")).toBeNull();
  });
});
