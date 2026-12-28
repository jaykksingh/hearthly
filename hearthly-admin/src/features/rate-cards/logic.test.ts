import { describe, expect, it } from "vitest";
import type { RateCard, RateCardRow } from "./types";
import {
  applyDraft,
  clearDrafts,
  commissionOf,
  draftCount,
  istInputToIso,
  makeDraft,
  publishDrafts,
  shownRate,
  toIstInput,
  validateEffectiveFrom,
  validateRates,
  validateSurge,
} from "./logic";

const card = (price: number, payout: number, status: RateCard["status"]) =>
  ({
    id: `c${price}`,
    version: 1,
    customer_price_paise: price,
    worker_payout_paise: payout,
    commission_paise: price - payout,
    commission_pct: 0,
    status,
  }) as RateCard;

const row = (id: string, draft: RateCard | null = null): RateCardRow => ({
  service: { id } as RateCardRow["service"],
  current: card(10000, 8000, "published"),
  scheduled: null,
  draft,
});

describe("draft state", () => {
  const rows = [row("a"), row("b", card(12000, 9000, "draft"))];
  it("counts drafts and shows the draft over current", () => {
    expect(draftCount(rows)).toBe(1);
    expect(shownRate(rows[1])?.customer_price_paise).toBe(12000);
    expect(shownRate(rows[0])?.customer_price_paise).toBe(10000);
  });
  it("applies and clears drafts immutably", () => {
    const next = applyDraft(rows, "a", card(11000, 9000, "draft"));
    expect(draftCount(next)).toBe(2);
    expect(draftCount(rows)).toBe(1);
    expect(draftCount(clearDrafts(next))).toBe(0);
  });
});

describe("validateRates / commissionOf", () => {
  it("rejects payout above price, allows equal", () => {
    expect(validateRates(10000, 10001)).toMatch(/cannot be more/);
    expect(validateRates(10000, 10000)).toBeNull();
  });
  it("computes commission", () => {
    expect(commissionOf(10000, 8000)).toEqual({ paise: 2000, pct: 20 });
    expect(commissionOf(0, 0)).toEqual({ paise: 0, pct: 0 });
  });
});

describe("IST dates", () => {
  it("converts between IST input and ISO", () => {
    expect(istInputToIso("2026-11-10T09:00")).toBe("2026-11-10T03:30:00.000Z");
    expect(toIstInput(new Date("2026-11-10T03:30:00Z"))).toBe(
      "2026-11-10T09:00",
    );
    expect(istInputToIso("nope")).toBeNull();
  });
  it("rejects effective times in the past", () => {
    const now = new Date("2026-11-10T03:30:30Z").getTime();
    expect(validateEffectiveFrom("2026-11-10T09:00", now)).toBeNull();
    expect(validateEffectiveFrom("2026-11-10T08:59", now)).toMatch(
      /now or later/,
    );
    expect(validateEffectiveFrom("", now)).toMatch(/Pick/);
  });
  it("validates surge pct and window", () => {
    const ok = {
      pct: 20,
      startsLocal: "2026-11-10T00:00",
      endsLocal: "2026-11-12T00:00",
    };
    expect(validateSurge(ok)).toBeNull();
    expect(validateSurge({ ...ok, pct: 0 })).toMatch(/1 to 200/);
    expect(validateSurge({ ...ok, pct: 201 })).toMatch(/1 to 200/);
    expect(validateSurge({ ...ok, endsLocal: ok.startsLocal })).toMatch(
      /after/,
    );
  });
});

describe("makeDraft and publishDrafts", () => {
  const author = { id: "u1", full_name: "Priya Nair" };
  const now = Date.parse("2026-11-12T04:30:00Z");

  it("builds a draft with the next version and its commission", () => {
    const d = makeDraft(row("a"), 12000, 9000);
    expect(d).toMatchObject({
      status: "draft",
      version: 2,
      commission_paise: 3000,
      commission_pct: 25,
    });
  });

  it("publishes drafts as live when the time has arrived", () => {
    const r = row("a", makeDraft(row("a"), 12000, 9000));
    const out = publishDrafts(
      [r, row("b")],
      "2026-11-12T04:00:00.000Z",
      "Rate review",
      author,
      now,
    );
    expect(out.rows[0].draft).toBeNull();
    expect(out.rows[0].current?.customer_price_paise).toBe(12000);
    expect(out.rows[1]).toEqual(row("b"));
    expect(out.history).toHaveLength(1);
    expect(out.history[0].from?.customer_price_paise).toBe(10000);
    expect(out.history[0].note).toBe("Rate review");
  });

  it("schedules drafts for a later effective time", () => {
    const r = row("a", makeDraft(row("a"), 12000, 9000));
    const out = publishDrafts(
      [r],
      "2026-11-20T04:00:00.000Z",
      "Festival",
      author,
      now,
    );
    expect(out.rows[0].current?.customer_price_paise).toBe(10000);
    expect(out.rows[0].scheduled?.customer_price_paise).toBe(12000);
  });
});
