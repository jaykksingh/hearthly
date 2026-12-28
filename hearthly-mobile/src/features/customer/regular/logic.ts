import { formatDate, formatTime, type Lang } from '@/shared/format';
import type { CalendarDay, CalendarStatus, RegularWindow } from './types';

const DAY = 86400000;
const IST = 330 * 60000;
const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** YYYY-MM-DD in IST. */
export const istDay = (ms: number) =>
  new Date(ms + IST).toISOString().slice(0, 10);

export const addDays = (day: string, n: number) =>
  new Date(toUtc(day) + n * DAY).toISOString().slice(0, 10);

/** 0 = Sunday. */
export const weekdayOf = (day: string) => new Date(toUtc(day)).getUTCDay();

export const daysInMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export type CalendarRules = {
  start: string;
  skips: string[];
  substitutes: Record<string, string>;
  /** Paused from..until (inclusive; until null = open). */
  paused?: { from: string; until: string | null } | null;
  endsOn?: string | null;
};

/** Status of one day for the arrangement. */
export function dayStatus(
  rules: CalendarRules,
  day: string,
  today: string,
): CalendarStatus {
  if (day < rules.start || (rules.endsOn && day > rules.endsOn)) {
    return 'none';
  }
  if (rules.skips.includes(day)) {
    return 'skipped';
  }
  const p = rules.paused;
  if (p && day >= p.from && (!p.until || day <= p.until)) {
    return 'paused';
  }
  if (day in rules.substitutes) {
    return 'substitute';
  }
  return day < today ? 'present' : 'scheduled';
}

export function buildCalendar(
  month: string,
  rules: CalendarRules,
  today: string,
): CalendarDay[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { date, status: dayStatus(rules, date, today), is_today: date === today };
  });
}

/** Visits that happened up to and including `today` (visits before it count in full). */
export function monthSummary(days: CalendarDay[], today: string, ratePaise: number) {
  const visits = days.filter(
    d =>
      (d.status === 'present' || d.status === 'substitute') &&
      d.date <= today,
  ).length;
  return { visits, amount_paise: visits * ratePaise };
}

/** Leading blank cells so the first day lands on its weekday (Monday first). */
export function leadingBlanks(firstDay: string): number {
  return (weekdayOf(firstDay) + 6) % 7;
}

/** The grid: `null` for blanks, then every day of the month. */
export function monthGrid(month: string, days: CalendarDay[]): (CalendarDay | null)[] {
  const blanks = leadingBlanks(`${month}-01`);
  return [...Array<null>(blanks).fill(null), ...days];
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTHS_HI = ['जनवरी','फ़रवरी','मार्च','अप्रैल','मई','जून','जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर'];

export function monthLabel(month: string, lang: Lang): string {
  const [y, m] = month.split('-').map(Number);
  return `${(lang === 'hi' ? MONTHS_HI : MONTHS_EN)[m - 1]} ${y}`;
}

/** "07:00" -> "7:00 AM" / "सुबह 7:00" (IST). */
export function formatClock(hhmm: string, lang: Lang): string {
  return formatTime(`2026-01-01T${hhmm}:00+05:30`, lang);
}

export function formatWindow(w: RegularWindow, lang: Lang) {
  return { start: formatClock(w.start, lang), end: formatClock(w.end, lang) };
}

/** Day numbers of "YYYY-MM-DD" days, for labels in the pickers. */
export const formatDay = (day: string, lang: Lang) =>
  // Noon IST keeps the date stable in every time zone.
  formatDate(`${day}T12:00:00+05:30`, lang);

/** The next `n` days after today that can still be skipped. */
export function skippableDays(
  today: string,
  taken: CalendarDay[],
  n = 14,
): string[] {
  const blocked = new Set(
    taken.filter(d => d.status !== 'scheduled').map(d => d.date),
  );
  const out: string[] = [];
  for (let i = 1; i <= 30 && out.length < n; i++) {
    const d = addDays(today, i);
    if (!blocked.has(d)) {
      out.push(d);
    }
  }
  return out;
}

export type PauseChoice = 'd3' | 'w1' | 'w2' | 'open';

/** Pause starts tomorrow; `until` is the last paused day (null = open). */
export function pauseRange(choice: PauseChoice, today: string) {
  const from = addDays(today, 1);
  const len = { d3: 3, w1: 7, w2: 14, open: 0 }[choice];
  return { from, until: len ? addDays(from, len - 1) : null };
}

export const WINDOW_STARTS = ['06:00', '07:00', '08:00', '09:00', '10:00'];

/** Two-hour window starting at `start`. */
export function windowFor(start: string): RegularWindow {
  const h = Number(start.slice(0, 2)) + 2;
  return { start, end: `${String(h).padStart(2, '0')}:${start.slice(3)}` };
}

export function lastDayFor(choice: 'today' | 'in3' | 'in7', today: string) {
  return addDays(today, { today: 0, in3: 3, in7: 7 }[choice]);
}

export type CellTone = 'leaf' | 'marigold' | 'muted' | 'none' | 'upcoming';

export const cellTone = (s: CalendarStatus): CellTone =>
  ({
    present: 'leaf',
    substitute: 'marigold',
    skipped: 'muted',
    paused: 'muted',
    scheduled: 'upcoming',
    none: 'none',
  } as const)[s];
