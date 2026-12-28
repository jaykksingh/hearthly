import type {
  QuietCustomer,
  ReportCategory,
  ReportSummary,
  ReportWeek,
} from "./types";

const D = 24 * 3_600_000;

const weekMs = 7 * D;
const mondayOf = (d: Date) => {
  const x = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x;
};
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
};

const catDefs: [string, string, number, number, string, number, number][] = [
  ["house_help", "House help", 0.328, 96, "12 min", 78, 1.4],
  ["cook", "Cook", 0.25, 95, "9 min", 81, 1.1],
  ["electrician", "Electrician", 0.127, 93, "22 min", 49, 1.9],
  ["plumber", "Plumber", 0.107, 90, "27 min", 44, 2.6],
  ["carpenter", "Carpenter", 0.039, 86, "41 min", 31, 3.2],
  ["painter", "Painter", 0.017, 88, "1 day (quote)", 18, 2.1],
  ["mason_helpers", "Mason and helpers", 0.024, 91, "34 min", 26, 2.4],
  ["party_helper", "Party helper", 0.009, 94, "16 min", 35, 0.9],
];

export function buildReport(from: string, to: string): ReportSummary {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  const weekly: ReportWeek[] = [];
  for (let w = mondayOf(start); +w <= +end; w = new Date(+w + weekMs)) {
    const k = ymd(w);
    const bookings = Math.round(900 + hash(k + "b") * 260);
    const fill = Math.min(98, Math.round(85 + hash(k + "f") * 10));
    const gmv = Math.round(bookings * (fill / 100) * 41000);
    const commission = Math.round(gmv * 0.18);
    weekly.push({
      week_start: k,
      bookings,
      fill_rate_pct: fill,
      gmv_paise: gmv,
      commission_paise: commission,
      payouts_paise: gmv - commission,
    });
  }
  const sum = (f: (w: ReportWeek) => number) =>
    weekly.reduce((a, w) => a + f(w), 0);
  const bookings = sum((w) => w.bookings);
  const gmv = sum((w) => w.gmv_paise);
  const commission = sum((w) => w.commission_paise);
  const categories: ReportCategory[] = catDefs.map(
    ([category, label, share, fill, med, rep, ns]) => {
      const b = Math.round(bookings * share);
      const g = Math.round(gmv * share);
      return {
        category,
        label,
        bookings: b,
        fill_rate_pct: fill,
        median_assign: med,
        repeat_rate_pct: rep,
        no_show_pct: ns,
        gmv_paise: g,
        commission_paise: Math.round(g * 0.18),
      };
    },
  );
  const quiet: QuietCustomer[] = [
    ["c1", "Rahul Verma", "Cook", 3, 9, "high"],
    ["c2", "Meera Joshi", "House help", 5, 14, "high"],
    ["c3", "Sanjay Mehta", "Electrician", 6, 4, "watch"],
    ["c4", "Neha Gupta", "Plumber", 7, 3, "low"],
  ].map(([id, name, category, d, n, risk]) => ({
    customer_id: id as string,
    name: name as string,
    category: category as string,
    last_booked_at: new Date(+end - (Number(d) + 14) * D).toISOString(),
    bookings: n as number,
    risk: risk as QuietCustomer["risk"],
  }));
  return {
    range: { from, to },
    kpis: {
      fill_rate_pct: weekly.length
        ? Math.round(sum((w) => w.fill_rate_pct) / weekly.length)
        : 0,
      median_assign_minutes: 19,
      repeat_rate_pct: 61,
      no_show_rate_pct: 1.8,
      bookings,
      gmv_paise: gmv,
      commission_paise: commission,
      payouts_paise: sum((w) => w.payouts_paise),
    },
    weekly,
    categories,
    quiet_customers: quiet,
  };
}
