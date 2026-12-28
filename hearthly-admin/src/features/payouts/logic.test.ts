import { describe, expect, it } from "vitest";
import { seedPayouts } from "./data";
import {
  filterPayouts,
  isRetryable,
  payoutKpis,
  retryAll,
  retryPayout,
} from "./logic";

describe("payouts logic", () => {
  const list = seedPayouts();
  it("counts by status and filters", () => {
    const { rows, counts } = filterPayouts(list, "failed", "");
    expect(rows).toHaveLength(5);
    expect(counts.all).toBe(list.length);
    expect(filterPayouts(list, "all", "ramesh").rows[0].worker.name).toBe(
      "Ramesh Kumar",
    );
  });
  it("name mismatch is not retryable", () => {
    expect(isRetryable(list.find((p) => p.failure === "name_mismatch")!)).toBe(
      false,
    );
    expect(isRetryable(list.find((p) => p.failure === "bank_limit")!)).toBe(
      true,
    );
  });
  it("retry moves a payout to pending and updates the tiles", () => {
    const k0 = payoutKpis(list, new Set());
    expect(k0.failed_count).toBe(5);
    expect(k0.failed_paise).toBe(415000);
    const next = retryPayout(list, "po-5");
    expect(next.find((p) => p.id === "po-5")?.status).toBe("pending");
    const k1 = payoutKpis(next, new Set(["po-5"]));
    expect(k1.failed_count).toBe(4);
    expect(k1.pending_count).toBe(45);
  });
  it("retry all skips blocked payouts", () => {
    const r = retryAll(list);
    expect(r.retried).toBe(4);
    expect(r.blocked).toBe(1);
    expect(r.list.filter((p) => p.status === "failed")).toHaveLength(1);
  });
});
