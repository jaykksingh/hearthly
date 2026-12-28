import { DEMO_NOW } from "@/lib/demo-user";
/**
 * Formatting helpers (PLT-DSN-07, DESIGN_SPEC 2.3). All times are IST.
 * Intl can emit narrow no-break spaces (U+202F) in newer ICU; normalise them.
 */

const IST = "Asia/Kolkata";

const normalise = (s: string) => s.replace(/[  ]/g, " ");

const money0 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const money2 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Rupees with Indian grouping; decimals only when paise exist. ₹1,25,000 · ₹249 · ₹249.50 */
export function formatMoney(rupees: number): string {
  const paise = Math.round(rupees * 100);
  const hasPaise = paise % 100 !== 0;
  return (hasPaise ? money2 : money0).format(paise / 100);
}

const dateFmt = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: IST,
});
const timeFmt = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: IST,
});

const toDate = (v: string | number | Date) =>
  v instanceof Date ? v : new Date(v);

/** "Mon, Nov 2" in IST */
export function formatDate(v: string | number | Date): string {
  return normalise(dateFmt.format(toDate(v)));
}

/** "7:00 AM" in IST */
export function formatTime(v: string | number | Date): string {
  return normalise(timeFmt.format(toDate(v)));
}

/** "Mon, Nov 2, 7:00 AM" in IST */
export function formatDateTime(v: string | number | Date): string {
  return `${formatDate(v)}, ${formatTime(v)}`;
}

/** Last 10 digits of an Indian number, or null when there are fewer. */
function tenDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : null;
}

/** "+91 98765 43210" (+91 then 5 + 5). Falls back to the input if it is not a 10-digit number. */
export function formatPhone(phone: string): string {
  const d = tenDigits(phone);
  return d ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : phone;
}

/** "+91 98••• ••210": the admin default for phone numbers. */
export function maskPhone(phone: string): string {
  const d = tenDigits(phone);
  return d ? `+91 ${d.slice(0, 2)}••• ••${d.slice(7)}` : phone;
}

/** Aadhaar only ever shows as "XXXX XXXX 4821". Accepts a full number, a masked value or just the last 4. */
export function maskAadhaar(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  const last4 = digits.length >= 4 ? digits.slice(-4) : null;
  return `XXXX XXXX ${last4 ?? "XXXX"}`;
}

/** "SY" for "Suresh Yadav" */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** Waiting age: "12 min", "5 h", "3 d". */
export function formatWaiting(
  since: string | number | Date,
  now: number | Date = DEMO_NOW,
): string {
  const ms = Math.max(0, +toDate(now) - +toDate(since));
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}
