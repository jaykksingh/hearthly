import { DEMO_NOW } from "@/lib/demo-user";
import type { ReportSummary, ReportsQuery } from "./types";
import { paiseCsv, toCsv } from "@/features/control/csv";

export const TARGETS = { fill: 90, assignMinutes: 30, noShow: 1.5 } as const;

const IST_MS = 5.5 * 3_600_000;
export const istToday = (now = DEMO_NOW) =>
  new Date(now + IST_MS).toISOString().slice(0, 10);

const addDays = (ymd: string, n: number) =>
  new Date(+new Date(`${ymd}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** "Last 30 days" ends today and includes today. */
export function last30Days(now = DEMO_NOW): ReportsQuery {
  const to = istToday(now);
  return { from: addDays(to, -29), to };
}

/** Error text for an invalid range, or null. Limit 366 days, matching the API. */
export function validateRange(r: ReportsQuery): string | null {
  if (!r.from || !r.to) return "Choose both dates.";
  if (r.from > r.to) return "The start date must be on or before the end date.";
  const days = (+new Date(r.to) - +new Date(r.from)) / 86_400_000;
  if (days > 366) return "Choose a range of 366 days or less.";
  return null;
}

export type Health = "good" | "watch" | "bad";
export const fillTone = (v: number): Health =>
  v >= TARGETS.fill ? "good" : v >= TARGETS.fill - 3 ? "watch" : "bad";
export const assignTone = (m: number): Health =>
  m <= TARGETS.assignMinutes
    ? "good"
    : m <= TARGETS.assignMinutes + 10
      ? "watch"
      : "bad";
export const noShowTone = (v: number): Health =>
  v <= TARGETS.noShow ? "good" : v <= TARGETS.noShow + 1 ? "watch" : "bad";

/** Largest chart value rounded up to a tidy tick step. */
export function niceMax(max: number, steps = 4): { max: number; step: number } {
  if (max <= 0) return { max: steps, step: 1 };
  const raw = max / steps;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step =
    (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
  return { max: step * steps, step };
}

/** Compact rupees for chart axes: 12,34,000 paise*100 -> "₹12.3 L". */
export function compactRupees(paise: number): string {
  const r = paise / 100;
  if (r >= 1e7) return `₹${+(r / 1e7).toFixed(1)} Cr`;
  if (r >= 1e5) return `₹${+(r / 1e5).toFixed(1)} L`;
  if (r >= 1e3) return `₹${+(r / 1e3).toFixed(1)}k`;
  return `₹${Math.round(r)}`;
}

export type ReportTab = "quality" | "financial";

/** CSV for the tab on screen: weekly table, then category table. */
export function reportCsv(rep: ReportSummary, tab: ReportTab): string {
  if (tab === "quality") {
    return [
      toCsv(
        ["Week starting", "Bookings", "Fill rate %"],
        rep.weekly.map((w) => [w.week_start, w.bookings, w.fill_rate_pct]),
      ),
      "",
      toCsv(
        [
          "Category",
          "Bookings",
          "Fill rate %",
          "Median assign",
          "Repeat 30 days %",
          "No-show %",
        ],
        rep.categories.map((c) => [
          c.label,
          c.bookings,
          c.fill_rate_pct,
          c.median_assign,
          c.repeat_rate_pct,
          c.no_show_pct,
        ]),
      ),
    ].join("\r\n");
  }
  return [
    toCsv(
      [
        "Week starting",
        "Bookings",
        "GMV (INR)",
        "Commission (INR)",
        "Payouts (INR)",
      ],
      rep.weekly.map((w) => [
        w.week_start,
        w.bookings,
        paiseCsv(w.gmv_paise),
        paiseCsv(w.commission_paise),
        paiseCsv(w.payouts_paise),
      ]),
    ),
    "",
    toCsv(
      ["Category", "Bookings", "GMV (INR)", "Commission (INR)"],
      rep.categories.map((c) => [
        c.label,
        c.bookings,
        paiseCsv(c.gmv_paise),
        paiseCsv(c.commission_paise),
      ]),
    ),
  ].join("\r\n");
}

export const reportFilename = (r: ReportsQuery, tab: ReportTab) =>
  `hearthly-${tab}-report-${r.from}-to-${r.to}.csv`;
