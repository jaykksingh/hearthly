import { DEMO_NOW } from "@/lib/demo-user";
import type { RateCard, RateCardRow, RateHistoryItem } from "./types";

/** Draft and publish state helpers for the rate card editor (ADM-RTC-01/02). */

export const draftCount = (rows: RateCardRow[]) =>
  rows.filter((r) => r.draft).length;

/** The rate shown in the table: the draft when there is one, else the current card. */
export const shownRate = (row: RateCardRow): RateCard | null =>
  row.draft ?? row.current;

/** Replace one service's draft after `PUT /drafts/:serviceId`. */
export const applyDraft = (
  rows: RateCardRow[],
  serviceId: string,
  draft: RateCard,
): RateCardRow[] =>
  rows.map((r) => (r.service.id === serviceId ? { ...r, draft } : r));

export const clearDrafts = (rows: RateCardRow[]): RateCardRow[] =>
  rows.map((r) => ({ ...r, draft: null }));

/** A local draft rate card for a service (no server: the id is made up). */
export function makeDraft(
  row: RateCardRow,
  pricePaise: number,
  payoutPaise: number,
): RateCard {
  const { paise, pct } = commissionOf(pricePaise, payoutPaise);
  return {
    id: `draft-${row.service.id}`,
    version: (row.current?.version ?? 0) + 1,
    customer_price_paise: pricePaise,
    worker_payout_paise: payoutPaise,
    commission_paise: paise,
    commission_pct: pct,
    status: "draft",
    effective_from: null,
    note: null,
    created_by: null,
    published_at: null,
  };
}

/**
 * Publish every draft: live now when `effectiveIso` has arrived, otherwise scheduled.
 * Returns the new rows and the change-history entries to prepend.
 */
export function publishDrafts(
  rows: RateCardRow[],
  effectiveIso: string,
  note: string,
  author: RateHistoryItem["author"],
  now: number = DEMO_NOW,
): { rows: RateCardRow[]; history: RateHistoryItem[] } {
  const live = +new Date(effectiveIso) <= now;
  const history: RateHistoryItem[] = [];
  const next = rows.map((r) => {
    if (!r.draft) return r;
    const published: RateCard = {
      ...r.draft,
      status: "published",
      effective_from: effectiveIso,
      note,
      published_at: new Date(now).toISOString(),
    };
    history.push({
      service: { id: r.service.id, slug: r.service.slug, name: r.service.name },
      version: published.version,
      effective_from: effectiveIso,
      from: r.current && {
        customer_price_paise: r.current.customer_price_paise,
        worker_payout_paise: r.current.worker_payout_paise,
      },
      to: {
        customer_price_paise: published.customer_price_paise,
        worker_payout_paise: published.worker_payout_paise,
      },
      author,
      note,
      published_at: published.published_at!,
    });
    return live
      ? { ...r, draft: null, current: published, scheduled: null }
      : { ...r, draft: null, scheduled: published };
  });
  return { rows: next, history };
}

/** Payout may equal the price (zero commission) but never exceed it. */
export function validateRates(
  pricePaise: number,
  payoutPaise: number,
): string | null {
  if (payoutPaise > pricePaise)
    return "Worker payout cannot be more than the customer price.";
  return null;
}

export function commissionOf(pricePaise: number, payoutPaise: number) {
  const paise = pricePaise - payoutPaise;
  const pct = pricePaise > 0 ? Math.round((paise / pricePaise) * 1000) / 10 : 0;
  return { paise, pct };
}

const IST_OFFSET_MIN = 330;

/** `datetime-local` value ("2026-11-10T09:00") of an instant, read in IST. */
export function toIstInput(at: number | Date): string {
  const d = new Date(+at + IST_OFFSET_MIN * 60_000);
  return d.toISOString().slice(0, 16);
}

/** Reads a `datetime-local` value as IST and returns an ISO string; null if invalid. */
export function istInputToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const d = new Date(`${local}:00+05:30`);
  return Number.isNaN(+d) ? null : d.toISOString();
}

/** Effective date and time must not be in the past (IST). */
export function validateEffectiveFrom(
  local: string,
  now: number = DEMO_NOW,
): string | null {
  const iso = istInputToIso(local);
  if (!iso) return "Pick an effective date and time.";
  if (+new Date(iso) < Math.floor(now / 60_000) * 60_000)
    return "Effective date and time must be now or later.";
  return null;
}

export function validateSurge(v: {
  pct: number;
  startsLocal: string;
  endsLocal: string;
}): string | null {
  if (!Number.isInteger(v.pct) || v.pct < 1 || v.pct > 200)
    return "Surge must be a whole number from 1 to 200.";
  const s = istInputToIso(v.startsLocal);
  const e = istInputToIso(v.endsLocal);
  if (!s || !e) return "Pick a start and an end.";
  if (+new Date(e) <= +new Date(s)) return "The end must be after the start.";
  return null;
}
