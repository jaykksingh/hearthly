import type { EarningLine, Payout, PayoutStatus } from './types';
import type { PillTone } from '@/shared/components';

const DAY = 86400000;
const IST_MS = 330 * 60 * 1000;

export type EarnRange = 'today' | 'week' | 'month';

/** IST calendar day number of a moment (days since 1970-01-01 IST). */
export const dayNumber = (ms: number): number =>
  Math.floor((ms + IST_MS) / DAY);

const monthKey = (ms: number): string => {
  const d = new Date(ms + IST_MS);
  return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
};

/** Lines that fall in the range, counted in IST days up to and including today. */
export function linesInRange(
  lines: EarningLine[],
  range: EarnRange,
  now: number,
): EarningLine[] {
  const today = dayNumber(now);
  return lines.filter(l => {
    const ms = Date.parse(l.at);
    const d = dayNumber(ms);
    if (d > today) {
      return false;
    }
    if (range === 'today') {
      return d === today;
    }
    if (range === 'week') {
      return d > today - 7;
    }
    return monthKey(ms) === monthKey(now);
  });
}

export type Totals = {
  earnings_paise: number;
  jobs: number;
  /** Material refunded at cost, never part of earnings. */
  material_paise: number;
};

export function totalsFor(
  lines: EarningLine[],
  range: EarnRange,
  now: number,
): Totals {
  const inRange = linesInRange(lines, range, now);
  return {
    earnings_paise: inRange.reduce((s, l) => s + l.amount_paise, 0),
    jobs: inRange.length,
    material_paise: inRange.reduce((s, l) => s + l.material_refund_paise, 0),
  };
}

export type DayBar = {
  day: number;
  /** 0 = Sunday. */
  weekday: number;
  total_paise: number;
  isToday: boolean;
};

/** Seven bars, oldest first, ending today. A day without jobs has total 0. */
export function weekBars(lines: EarningLine[], now: number): DayBar[] {
  const today = dayNumber(now);
  const bars: DayBar[] = [];
  for (let d = today - 6; d <= today; d++) {
    bars.push({
      day: d,
      weekday: (new Date(d * DAY).getUTCDay() + 0) % 7,
      total_paise: 0,
      isToday: d === today,
    });
  }
  linesInRange(lines, 'week', now).forEach(l => {
    const bar = bars.find(b => b.day === dayNumber(Date.parse(l.at)));
    if (bar) {
      bar.total_paise += l.amount_paise;
    }
  });
  return bars;
}

/** Bar height in px for a total, with a 2 px stub for a day off. */
export function barHeight(total: number, max: number, full: number): number {
  if (total <= 0 || max <= 0) {
    return 2;
  }
  return Math.max(4, Math.round((total / max) * full));
}

export type DayGroup = { day: number; at: string; lines: EarningLine[] };

/** Groups lines by IST day, newest day first and newest line first. */
export function groupByDay(lines: EarningLine[]): DayGroup[] {
  const map = new Map<number, DayGroup>();
  [...lines]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .forEach(l => {
      const day = dayNumber(Date.parse(l.at));
      const g = map.get(day);
      if (g) {
        g.lines.push(l);
      } else {
        map.set(day, { day, at: l.at, lines: [l] });
      }
    });
  return [...map.values()].sort((a, b) => b.day - a.day);
}

export function payoutTone(s: PayoutStatus): PillTone {
  return s === 'sent' ? 'success' : s === 'failed' ? 'danger' : 'warning';
}

/** Sent payouts of the last 7 days, and how many transfers made that. */
export function weekSent(
  items: Payout[],
  now: number,
): { paise: number; count: number } {
  const today = dayNumber(now);
  const sent = items.filter(
    p =>
      p.status === 'sent' &&
      dayNumber(Date.parse(p.at)) > today - 7 &&
      dayNumber(Date.parse(p.at)) <= today,
  );
  return {
    paise: sent.reduce((s, p) => s + p.amount_paise, 0),
    count: sent.length,
  };
}

export const failedPayouts = (items: Payout[]): Payout[] =>
  items.filter(p => p.status === 'failed');

/** Payouts that are not failed, grouped by day, newest first. */
export function groupPayoutsByDay(
  items: Payout[],
): { day: number; at: string; items: Payout[] }[] {
  const map = new Map<number, { day: number; at: string; items: Payout[] }>();
  [...items]
    .filter(p => p.status !== 'failed')
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .forEach(p => {
      const day = dayNumber(Date.parse(p.at));
      const g = map.get(day);
      if (g) {
        g.items.push(p);
      } else {
        map.set(day, { day, at: p.at, items: [p] });
      }
    });
  return [...map.values()].sort((a, b) => b.day - a.day);
}
