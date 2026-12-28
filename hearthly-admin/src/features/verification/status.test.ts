import { describe, expect, it } from "vitest";
import type { CheckStatus, QueueStatus, VerificationDetail } from "./types";
import {
  buildCheckRows,
  checkStatusPill,
  deriveQueueStatus,
  queueStatusPill,
} from "./status";

describe("queue status pills", () => {
  it("maps every QueueStatus to words and a tone", () => {
    const expected: Record<QueueStatus, [string, string]> = {
      new: ["New", "neutral"],
      police_pending: ["Police pending", "warning"],
      name_mismatch: ["Name mismatch", "danger"],
      skill_test_due: ["Skill test due", "warning"],
      ready_to_approve: ["Ready to approve", "success"],
    };
    for (const [k, [label, tone]] of Object.entries(expected)) {
      expect(queueStatusPill[k as QueueStatus]).toEqual({ label, tone });
    }
  });
  it("maps every CheckStatus", () => {
    expect(checkStatusPill.passed.tone).toBe("success");
    expect(checkStatusPill.pending.tone).toBe("warning");
    expect(checkStatusPill.failed.tone).toBe("danger");
    expect(checkStatusPill.not_started.tone).toBe("neutral");
  });
});

describe("deriveQueueStatus (contract rules 1-4)", () => {
  const s = (
    upi: CheckStatus,
    police: CheckStatus,
    skill: CheckStatus,
  ): QueueStatus =>
    deriveQueueStatus({
      upi_status: upi,
      police_status: police,
      skill_test_status: skill,
    });
  it("UPI failure wins", () => {
    expect(s("failed", "passed", "passed")).toBe("name_mismatch");
  });
  it("police before skill test", () => {
    expect(s("passed", "pending", "pending")).toBe("police_pending");
    expect(s("passed", "passed", "pending")).toBe("skill_test_due");
    expect(s("passed", "passed", "passed")).toBe("ready_to_approve");
  });
});

describe("buildCheckRows", () => {
  const detail = {
    partner: {
      kyc_name: "SURESH YADAV",
      aadhaar_masked: "XXXX XXXX 4821",
      upi_name: "SURESH YADAV",
      police_consent_at: "2026-10-27T06:00:00Z",
      trade: "mason",
    },
    checks: {
      phone_otp: "passed",
      aadhaar_ekyc: "passed",
      photo_match: "passed",
      upi_name: "passed",
      police: "pending",
      skill_test: "not_started",
    },
  } as unknown as VerificationDetail;

  it("returns the six checks in order, only police and skill test editable", () => {
    const rows = buildCheckRows(detail);
    expect(rows.map((r) => r.key)).toEqual([
      "phone_otp",
      "aadhaar_ekyc",
      "photo_match",
      "upi_name",
      "police",
      "skill_test",
    ]);
    expect(rows.filter((r) => r.editable).map((r) => r.key)).toEqual([
      "police",
      "skill_test",
    ]);
  });
  it("shows Aadhaar only masked", () => {
    const aadhaar = buildCheckRows(detail)[1].result;
    expect(aadhaar).toContain("XXXX XXXX 4821");
    expect(aadhaar).not.toMatch(/\d{8}/);
  });
});
