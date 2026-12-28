// Pure rules for job execution: timers, bill and payment totals, start code,
// running-late check, nav deep link, rating tags.
import type { BillLine, ChecklistItem, MaterialBill } from './types';

export const START_CODE_LENGTH = 4;
export const RUNNING_LATE_GRACE_MIN = 10;

/** Elapsed whole minutes since `startMs`, never negative. */
export function elapsedMinutes(startMs: number | null, nowMs: number): number {
  return startMs === null
    ? 0
    : Math.max(0, Math.floor((nowMs - startMs) / 60000));
}

export const splitMinutes = (m: number) => ({
  hours: Math.floor(m / 60),
  minutes: m % 60,
});

/** True when the ETA lands more than the grace period after the slot start. */
export function isRunningLate(
  slotStartMs: number,
  etaMinutes: number | null,
  nowMs: number,
): boolean {
  if (etaMinutes === null) {
    return false;
  }
  return (
    nowMs + etaMinutes * 60000 > slotStartMs + RUNNING_LATE_GRACE_MIN * 60000
  );
}

export const billTotal = (lines: BillLine[]): number =>
  lines.reduce((sum, l) => sum + l.amount_paise, 0);

/** Parses "60" or "60.50" into paise; null when empty or not a positive amount. */
export function parseRupees(text: string): number | null {
  const s = text.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    return null;
  }
  const paise = Math.round(parseFloat(s) * 100);
  return paise > 0 ? paise : null;
}

export type DraftLine = { name: string; amount: string };

export type BillValidation =
  | { ok: true; lines: BillLine[]; total_paise: number }
  | { ok: false; reason: 'photo' | 'lines' | 'line' };

/** A bill needs a receipt photo and at least one line with name and amount. */
export function validateBill(
  draft: DraftLine[],
  receiptUri: string | null,
): BillValidation {
  if (!receiptUri) {
    return { ok: false, reason: 'photo' };
  }
  const filled = draft.filter(d => d.name.trim() || d.amount.trim());
  if (filled.length === 0) {
    return { ok: false, reason: 'lines' };
  }
  const lines: BillLine[] = [];
  for (const d of filled) {
    const amount = parseRupees(d.amount);
    if (!d.name.trim() || amount === null) {
      return { ok: false, reason: 'line' };
    }
    lines.push({ name: d.name.trim(), amount_paise: amount });
  }
  return { ok: true, lines, total_paise: billTotal(lines) };
}

/** Material the customer will pay for: approved bills only. */
export const approvedMaterial = (bills: MaterialBill[]): number =>
  bills
    .filter(b => b.status === 'approved')
    .reduce((s, b) => s + b.total_paise, 0);

export const hasPendingBill = (bills: MaterialBill[]): boolean =>
  bills.some(b => b.status === 'pending');

export function checklistProgress(items: ChecklistItem[]) {
  const done = items.filter(i => i.done).length;
  return { done, total: items.length, complete: done === items.length };
}

/** The customer pays work + approved material (tips come after). */
export const amountDue = (e: { work_paise: number; bills: MaterialBill[] }) =>
  e.work_paise + approvedMaterial(e.bills);

/** What a bill turns into after the customer looks at it. */
export function billOutcome(
  total_paise: number,
  threshold: number,
): 'approved' | 'question' {
  return total_paise >= threshold ? 'question' : 'approved';
}

/** The start code matches; digits only. */
export const codeMatches = (entered: string, expected: string) =>
  entered === expected;

/** Turn-by-turn navigation deep link per platform. */
export function navigationUrl(
  lat: number,
  lng: number,
  os: 'ios' | 'android' | string,
): string {
  return os === 'ios'
    ? `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`
    : `google.navigation:q=${lat},${lng}`;
}

export const mapsLink = (lat: number, lng: number) =>
  `https://maps.google.com/?q=${lat},${lng}`;

/** Quick tags for rating the customer, by star count. */
export const POSITIVE_TAGS = [
  'polite',
  'paid_on_time',
  'easy_to_reach',
  'clear_instructions',
] as const;
export const NEGATIVE_TAGS = [
  'rude',
  'not_home',
  'extra_work',
  'late_payment',
] as const;

export const tagsForStars = (stars: number): readonly string[] =>
  stars === 0 ? [] : stars <= 2 ? NEGATIVE_TAGS : POSITIVE_TAGS;
