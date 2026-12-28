import { describe, expect, it } from "vitest";
import { seedRefunds } from "./data";
import { seedPayouts } from "@/features/payouts/data";
import { demoUser } from "@/lib/demo-user";
import {
  buildReconciliation,
  decideRefund,
  filterPayments,
  newRefund,
  parseRefundAmount,
  reconciliationCsv,
  refundDecision,
  refundableFor,
} from "./logic";
import { PAYMENT_ROWS } from "./data";

describe("payments logic", () => {
  it("blocks self approval", () => {
    const r = {
      status: "pending_approval" as const,
      requested_by: { id: "a", name: "A" },
    };
    expect(refundDecision(r, "a")).toEqual({
      canDecide: false,
      reason: "needs a second approver",
    });
    expect(refundDecision(r, "b").canDecide).toBe(true);
    expect(refundDecision({ ...r, status: "approved" }, "b").canDecide).toBe(
      false,
    );
  });
  it("validates amounts", () => {
    expect(parseRefundAmount("199.50", 25000)).toEqual({ paise: 19950 });
    expect(parseRefundAmount("0", null)).toHaveProperty("error");
    expect(parseRefundAmount("abc", null)).toHaveProperty("error");
    expect(parseRefundAmount("300", 25000)).toHaveProperty("error");
  });
  it("builds the reconciliation csv", () => {
    const csv = reconciliationCsv([
      {
        kind: "refund",
        reference: "rf-1",
        booking_ref: "BK-1",
        party: 'A, "B"',
        method: "UPI",
        amount_paise: -19900,
        status: "approved",
        at: "2026-11-12T06:00:00Z",
      },
      {
        kind: "payment",
        reference: "630",
        booking_ref: "BK-1",
        party: "C",
        method: "UPI",
        amount_paise: 24900,
        status: "paid",
        at: "2026-11-12T05:00:00Z",
      },
    ]);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Amount (INR)");
    expect(lines[1].startsWith("payment,630")).toBe(true);
    expect(lines[2]).toContain('"A, ""B"""');
    expect(lines[2]).toContain("-199.00");
  });
  it("filters payments", () => {
    expect(
      filterPayments(PAYMENT_ROWS, "autopay", "").every(
        (r) => r.method === "autopay",
      ),
    ).toBe(true);
    expect(filterPayments(PAYMENT_ROWS, "pending", "").length).toBeGreaterThan(
      0,
    );
    expect(filterPayments(PAYMENT_ROWS, "", "BK-48213")).toHaveLength(1);
  });
  it("raises a refund and enforces maker-checker end to end", () => {
    const refunds = seedRefunds();
    expect(refundableFor("BK-48244", refunds)).toBeNull(); // awaiting payment
    expect(
      newRefund(refunds, {
        booking_ref: "BK-1",
        amount_paise: 100,
        reason: "x",
      }),
    ).toHaveProperty("error");
    expect(
      newRefund(refunds, {
        booking_ref: "BK-48251",
        amount_paise: 99_999,
        reason: "x",
      }),
    ).toHaveProperty("error");
    const made = newRefund(refunds, {
      booking_ref: "BK-48251",
      amount_paise: 5000,
      reason: "late",
    });
    if (!("refund" in made)) throw new Error("expected a refund");
    const all = [made.refund, ...refunds];
    // The maker cannot decide their own refund.
    expect(decideRefund(all, made.refund.id, "approve", "")[0].status).toBe(
      "pending_approval",
    );
    // Seeded refunds were raised by someone else, so the demo user can approve.
    const out = decideRefund(all, "rf-seed-1", "approve", "");
    expect(out.find((r) => r.id === "rf-seed-1")?.status).toBe("approved");
    expect(out.find((r) => r.id === "rf-seed-1")?.decided_by?.id).toBe(
      demoUser.id,
    );
  });
  it("includes approved refunds and payouts in the reconciliation", () => {
    const refunds = decideRefund(seedRefunds(), "rf-seed-2", "approve", "");
    const rows = buildReconciliation(refunds, seedPayouts());
    expect(
      rows.some((r) => r.kind === "refund" && r.amount_paise === -109800),
    ).toBe(true);
    expect(rows.some((r) => r.kind === "payout")).toBe(true);
    expect(rows.some((r) => r.kind === "payment")).toBe(true);
  });
});
