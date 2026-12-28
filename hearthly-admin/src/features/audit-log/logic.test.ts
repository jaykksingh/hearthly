import { describe, expect, it } from "vitest";
import {
  actorOf,
  auditCsv,
  describe as summary,
  istDay,
  labelFor,
  targetOf,
  toQuery,
} from "./logic";
import type { AuditEntry } from "./types";

const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  id: "a1",
  created_at: "2026-11-12T10:00:00.000Z",
  actor_id: "u1",
  actor_name: "Priya Nair",
  actor_email: "priya@hearthly.local",
  action: "admin.staff.role_changed",
  target_type: "user",
  target_id: "u2",
  target_name: "Karan Bose",
  metadata: { from: "ops", to: "finance" },
  ip: "203.0.113.9",
  ...over,
});

describe("audit logic", () => {
  it("turns IST days into an API range: from the start of `from` to the end of `to`", () => {
    expect(
      toQuery(
        { from: "2026-11-12", to: "2026-11-12", actor: "u1", action: "" },
        2,
        10,
      ),
    ).toEqual({
      actor_id: "u1",
      from: "2026-11-11T18:30:00.000Z",
      to: "2026-11-12T18:30:00.000Z",
      page: 2,
      page_size: 10,
    });
    expect(toQuery({ entity_type: "staff_invite" }, 1, 20)).toEqual({
      target_type: "staff_invite",
      page: 1,
      page_size: 20,
    });
    // Month ends roll over.
    expect(toQuery({ to: "2026-11-30" }, 1, 10).to).toBe(
      "2026-11-30T18:30:00.000Z",
    );
  });

  it("describes entries in words", () => {
    expect(summary(entry())).toBe("Ops to Finance");
    expect(
      summary(
        entry({
          action: "admin.staff.invited",
          metadata: { email: "a@b.in", staff_role: "super_admin" },
        }),
      ),
    ).toBe("a@b.in as Super admin");
    expect(
      summary(
        entry({
          action: "admin.sign_in.failed",
          metadata: { reason: "invalid_credentials", attempts_left: 2 },
        }),
      ),
    ).toBe("Wrong password, 2 tries left");
    expect(
      summary(
        entry({
          action: "admin.sign_out",
          metadata: { reason: "role_changed" },
        }),
      ),
    ).toMatch(/role change/);
    expect(summary(entry({ action: "booking.cancelled", metadata: {} }))).toBe(
      "",
    );
  });

  it("labels known actions and keeps unknown ones readable", () => {
    expect(labelFor("admin.staff.invite_accepted")).toBe("Invite accepted");
    expect(labelFor("dispatch.assign")).toBe("dispatch.assign");
  });

  it("names the actor and the target, even when accounts are gone", () => {
    expect(actorOf(entry())).toBe("Priya Nair");
    expect(actorOf(entry({ actor_name: null, actor_email: null }))).toBe(
      "Deleted account",
    );
    expect(targetOf(entry())).toBe("Karan Bose");
    expect(
      targetOf(
        entry({
          target_type: "staff_invite",
          target_name: null,
          metadata: { email: "new@hearthly.local" },
        }),
      ),
    ).toBe("Invite for new@hearthly.local");
  });

  it("converts to IST across midnight", () => {
    expect(istDay("2026-11-11T19:00:00Z")).toBe("2026-11-12");
  });

  it("exports a header and one line per row", () => {
    const csv = auditCsv([entry(), entry({ id: "a2" })]).split("\r\n");
    expect(csv).toHaveLength(3);
    expect(csv[0]).toContain("IP address");
    expect(csv[1]).toContain("Ops to Finance");
  });
});
