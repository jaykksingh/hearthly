import { DEMO_NOW } from "@/lib/demo-user";
import { can } from "@/lib/access";
import type { Tone } from "@/components/ui/Pill";
import type {
  Camp,
  CampInput,
  CampStatus,
  CustomerListItem,
  Society,
  SocietyInput,
  WorkerListItem,
  WorkerTab,
  CustomerRisk,
  GateApproval,
  RegistrationStatus,
  RwaStatus,
  StaffRole,
  Trade,
  UpiStatus,
  WorkerStatus,
} from "./types";

/** ADM-WRK-03: Ops, Verification and Admin may suspend and change tiers; Support is read-only. */
export const canWriteWorkers = (r: StaffRole) => can(r, "writeWorkers");
/** Camps and societies: Ops and Admin only (access matrix). */
export const canWritePlaces = (r: StaffRole) => can(r, "writePlaces");

export const tradeLabel: Record<Trade, string> = {
  house_help: "House help",
  cook: "Cook",
  electrician: "Electrician",
  plumber: "Plumber",
  carpenter: "Carpenter",
  painter: "Painter",
  mason: "Mason",
  helper: "Helper",
  party_helper: "Party helper",
};
export const tradeOptions = (Object.keys(tradeLabel) as Trade[]).map((v) => ({
  value: v,
  label: tradeLabel[v],
}));

export const riskPill: Record<CustomerRisk, { label: string; tone: Tone }> = {
  none: { label: "No risk", tone: "success" },
  watching: { label: "Watching", tone: "neutral" },
  gone_quiet: { label: "Gone quiet", tone: "danger" },
};

export const workerStatusPill: Record<
  WorkerStatus,
  { label: string; tone: Tone }
> = {
  active: { label: "Active", tone: "success" },
  waiting_verification: { label: "Waiting verification", tone: "warning" },
  skill_test_due: { label: "Skill test due", tone: "warning" },
  suspended: { label: "Suspended", tone: "danger" },
};

export const upiPill: Record<UpiStatus, { label: string; tone: Tone }> = {
  verified: { label: "UPI verified", tone: "success" },
  not_added: { label: "Not added", tone: "neutral" },
  payout_failed: { label: "Payout failed", tone: "danger" },
};

export const campStatusPill: Record<CampStatus, { label: string; tone: Tone }> =
  {
    open: { label: "Open", tone: "success" },
    filling_up: { label: "Filling up", tone: "warning" },
    full: { label: "Camp full", tone: "danger" },
    completed: { label: "Completed", tone: "neutral" },
    cancelled: { label: "Cancelled", tone: "neutral" },
  };

export const regPill: Record<
  RegistrationStatus,
  { label: string; tone: Tone }
> = {
  confirmed: { label: "Confirmed", tone: "success" },
  waiting: { label: "Waiting for reply", tone: "warning" },
  retest: { label: "Retest", tone: "neutral" },
  checked_in: { label: "Checked in", tone: "success" },
  no_show: { label: "No show", tone: "danger" },
};

export const gateLabel: Record<GateApproval, string> = {
  gate_code: "4-digit gate code",
  guard_calls: "Guard calls resident",
  gate_app: "Gate app pass",
};

export const rwaPill: Record<RwaStatus, { label: string; tone: Tone }> = {
  partnered: { label: "Partnered", tone: "success" },
  in_talks: { label: "In talks", tone: "warning" },
  not_contacted: { label: "Not contacted", tone: "neutral" },
  declined: { label: "Declined", tone: "danger" },
};

export const pageCount = (total: number, size: number) =>
  Math.max(1, Math.ceil(total / size));

/** "Showing 1 to 8 of 24". */
export function rangeText(
  page: number,
  size: number,
  total: number,
  noun = "",
) {
  if (total === 0) return `No ${noun || "results"}`;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return `Showing ${from} to ${to} of ${total}${noun ? ` ${noun}` : ""}`;
}

/** "Today", "Yesterday", "5 days ago", else "Oct 9". */
export function relativeDay(iso: string | null, now = DEMO_NOW): string {
  if (!iso) return "Never";
  const days = Math.floor((now - +new Date(iso)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

/** "9:00 AM" from "09:00". */
export function time12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** Camp slots every 30 minutes from start up to (not including) end. */
export function campSlots(start: string, end: string): string[] {
  const toMin = (t: string) =>
    Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const out: string[] = [];
  for (let m = toMin(start); m < toMin(end); m += 30)
    out.push(
      time12(
        `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`,
      ),
    );
  return out;
}

export function slotsLeft(c: { capacity: number; booked: number }) {
  return Math.max(0, c.capacity - c.booked);
}

/** "Sat, Oct 31" from a YYYY-MM-DD local date. */
export function campDate(ymd: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(`${ymd}T00:00:00Z`))
    .replace(/^(\w+) (\w+)/, "$1, $2");
}

export function daysUntil(ymd: string, today = new Date(DEMO_NOW)): number {
  const t = new Date(today.getTime() + 5.5 * 3_600_000)
    .toISOString()
    .slice(0, 10);
  return Math.round(
    (+new Date(`${ymd}T00:00:00Z`) - +new Date(`${t}T00:00:00Z`)) / 86_400_000,
  );
}

export const inDaysText = (d: number) =>
  d < 0
    ? `${-d} days ago`
    : d === 0
      ? "today"
      : d === 1
        ? "tomorrow"
        : `in ${d} days`;

export interface StepErrors {
  [field: string]: string | undefined;
}

/** Assisted sign-up validation per step (ADM-CAMP-03). */
export function validateSignupStep(
  step: 0 | 1 | 2,
  f: {
    full_name: string;
    phone: string;
    aadhaar_last4: string;
    upi_id: string;
    consent: boolean;
    slot: string;
  },
): StepErrors {
  const e: StepErrors = {};
  if (step === 0) {
    if (!f.full_name.trim()) e.full_name = "Enter the worker's name.";
    if (f.phone.replace(/\D/g, "").slice(-10).length !== 10)
      e.phone = "Enter a 10-digit mobile number.";
  }
  if (step === 1) {
    if (!/^\d{4}$/.test(f.aadhaar_last4))
      e.aadhaar_last4 = "Enter the last 4 digits.";
    if (!/^[\w.-]+@\w+$/.test(f.upi_id))
      e.upi_id = "Enter a valid UPI ID, like name@bank.";
    if (!f.consent) e.consent = "The worker must agree to police verification.";
  }
  if (step === 2 && !f.slot) e.slot = "Pick a slot.";
  return e;
}

export function validateScore(v: string): string | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? null : "Score is 0 to 100.";
}

export function toCsv(rows: (string | number | null)[][]): string {
  return rows
    .map((r) =>
      r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");
}

/* ----------------------------- list queries (local) ---------------------------- */

export function paginate<T>(rows: T[], page: number, size: number): T[] {
  return rows.slice((page - 1) * size, page * size);
}

export function filterCustomers(
  all: CustomerListItem[],
  f: { q: string; society: string; regular: string; risk: string },
): CustomerListItem[] {
  const term = f.q.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  return all.filter(
    (c) =>
      (!term ||
        c.full_name.toLowerCase().includes(term) ||
        c.flat.toLowerCase().includes(term) ||
        (digits.length >= 3 && c.phone.includes(digits))) &&
      (!f.society || c.society === f.society) &&
      (f.regular !== "yes" || c.regular_help !== null) &&
      (f.regular !== "no" || c.regular_help === null) &&
      (f.risk !== "at_risk" || c.risk === "gone_quiet"),
  );
}

export function customerSummary(all: CustomerListItem[], now = DEMO_NOW) {
  return {
    total: all.length,
    withHelp: all.filter((c) => c.regular_help).length,
    bookedThisWeek: all.filter(
      (c) =>
        c.last_booking_at &&
        +new Date(c.last_booking_at) > now - 7 * 86_400_000,
    ).length,
    atRisk: all.filter((c) => c.risk === "gone_quiet").length,
  };
}

export interface WorkerRow extends WorkerListItem {
  home_km: number;
  language: "hi" | "en" | "both";
}

export const tabOf = (w: WorkerListItem): WorkerTab[] =>
  w.status === "suspended"
    ? ["suspended"]
    : w.status === "waiting_verification"
      ? ["waiting"]
      : w.online
        ? ["active", "online"]
        : ["active"];

/** Filters apply to every tab so the tab counts stay consistent with the filters. */
export function filterWorkers(
  all: WorkerRow[],
  f: {
    q: string;
    trade: string;
    tier: string;
    radius: number | "";
    language: string;
  },
) {
  const term = f.q.trim().toLowerCase();
  return all.filter(
    (w) =>
      (!term ||
        w.full_name.toLowerCase().includes(term) ||
        w.phone.includes(term)) &&
      (!f.trade || w.trade === f.trade) &&
      (!f.tier || w.tier === f.tier) &&
      (!f.radius || w.home_km <= f.radius) &&
      (!f.language || w.language === f.language || w.language === "both"),
  );
}

export function workerCounts(rows: WorkerListItem[]) {
  const c = { active: 0, online: 0, waiting: 0, suspended: 0 };
  rows.forEach((w) => tabOf(w).forEach((t) => (c[t] += 1)));
  return c;
}

export function filterSocieties(all: Society[], q: string, rwa: string) {
  const term = q.trim().toLowerCase();
  return all.filter(
    (s) =>
      (!rwa || s.rwa_status === rwa) &&
      (!term ||
        s.name.toLowerCase().includes(term) ||
        s.sector.toLowerCase().includes(term) ||
        (s.contact_name ?? "").toLowerCase().includes(term)),
  );
}

/** Returns an error message, or null when the society input is valid. */
export function validateSociety(
  f: SocietyInput,
  others: Society[],
  selfId?: string,
): string | null {
  if (!f.name.trim()) return "Society name is required.";
  if (
    others.some(
      (s) =>
        s.id !== selfId && s.name.toLowerCase() === f.name.trim().toLowerCase(),
    )
  )
    return "A society with this name already exists.";
  if (!(f.towers >= 1)) return "Towers must be at least 1.";
  if (!(f.flats >= 1)) return "Flats must be at least 1.";
  if (f.contact_phone && !/^\+?\d[\d ]{9,13}$/.test(f.contact_phone.trim()))
    return "Enter a valid contact phone number.";
  return null;
}

export function validateCamp(
  f: CampInput,
  booked = 0,
  today = "",
): string | null {
  if (!f.venue.trim()) return "Venue is required.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return "Pick a date.";
  if (today && f.date < today) return "The camp date cannot be in the past.";
  if (!(f.capacity >= 1)) return "Capacity must be at least 1.";
  if (f.capacity < booked)
    return `${booked} workers are already booked. Capacity cannot go lower.`;
  if (f.end_time <= f.start_time)
    return "End time must be after the start time.";
  if (f.trades.length === 0) return "Pick at least one trade.";
  return null;
}

export function campStatusOf(
  c: Pick<Camp, "booked" | "capacity" | "date">,
  today: string,
): CampStatus {
  if (c.date < today) return "completed";
  if (c.booked >= c.capacity) return "full";
  if (c.booked / c.capacity >= 0.8) return "filling_up";
  return "open";
}
