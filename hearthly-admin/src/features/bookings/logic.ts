import type { Tone } from "@/components/ui/Pill";
import { DEMO_DAY_START, DEMO_NOW, demoUser } from "@/lib/demo-user";
import type { StaffRole } from "@/types";
import { can, canOperate } from "@/lib/access";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import type {
  AdminBookingRow,
  BookingDetail,
  BookingFlag,
  CancelReason,
  ReassignCandidate,
  BookingQuery,
  BookingStatus,
  BookingTab,
} from "./types";
import { tabOf } from "./data";

/** Contract 10.3: cancel and reassign need ops or super_admin; support is read-only. */
export const canWriteBookings = (role: StaffRole) => canOperate(role);

/** Notes are open to every role that can see bookings. */
export const canAddNotes = (role: StaffRole) => can(role, "addNotes");

export const READ_ONLY_NOTE = "Support is read-only on bookings.";

export const tabs: { id: BookingTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "finding", label: "Finding worker" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In progress" },
  { id: "done", label: "Done" },
  { id: "canceled", label: "Canceled" },
];

export const statusLabel: Record<BookingStatus, string> = {
  requested: "Requested",
  quote_pending: "Quote pending",
  quote_received: "Quote received",
  finding_worker: "Finding worker",
  unfilled: "Finding worker",
  assigned: "Assigned",
  substitute_pending: "Finding substitute",
  canceled: "Canceled",
  on_the_way: "On the way",
  arrived: "Arrived",
  in_progress: "In progress",
  awaiting_payment: "Awaiting payment",
  paid: "Done",
  completed: "Done",
  disputed: "Disputed",
  refunded: "Refunded",
};

const statusTone: Partial<Record<BookingStatus, Tone>> = {
  requested: "neutral",
  finding_worker: "warning",
  unfilled: "danger",
  substitute_pending: "warning",
  assigned: "neutral",
  on_the_way: "warning",
  arrived: "warning",
  in_progress: "warning",
  awaiting_payment: "warning",
  paid: "success",
  completed: "success",
  disputed: "danger",
  canceled: "neutral",
  refunded: "neutral",
};

/** Pill for the list and detail. A flag (late, disputed bill) takes precedence. */
export function statusPill(
  status: BookingStatus,
  flag: BookingFlag | null,
): { label: string; tone: Tone } {
  if (flag === "worker_late") return { label: "Worker late", tone: "warning" };
  if (flag === "bill_disputed")
    return { label: "Bill disputed", tone: "danger" };
  return { label: statusLabel[status], tone: statusTone[status] ?? "neutral" };
}

export const statusOptions: { value: string; label: string }[] = [
  { value: "", label: "Any status" },
  { value: "finding_worker", label: "Finding worker" },
  { value: "unfilled", label: "Unfilled" },
  { value: "assigned", label: "Assigned" },
  { value: "on_the_way", label: "On the way" },
  { value: "in_progress", label: "In progress" },
  { value: "awaiting_payment", label: "Awaiting payment" },
  { value: "completed", label: "Done" },
  { value: "canceled", label: "Canceled" },
];

export const categoryOptions = [
  { value: "", label: "All categories" },
  { value: "house-help", label: "House help" },
  { value: "cook", label: "Cook" },
  { value: "electrician", label: "Electrician" },
  { value: "plumber", label: "Plumber" },
  { value: "carpenter", label: "Carpenter" },
  { value: "painter", label: "Painter" },
  { value: "mason", label: "Mason and helpers" },
  { value: "party-helper", label: "Party helper" },
];

export const societyOptions = [
  { value: "", label: "All societies" },
  { value: "soc-gaur2", label: "Gaur City 2" },
  { value: "soc-ace", label: "Ace Divino" },
  { value: "soc-eco", label: "Supertech Eco Village 2" },
  { value: "soc-pan", label: "Panchsheel Greens 2" },
  { value: "soc-mah", label: "Mahagun Mywoods" },
  { value: "soc-bhu", label: "Bhutani Cherry County" },
];

export const rangeOptions = [
  { value: "", label: "Any date" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "last7", label: "Last 7 days" },
];

const dayKey = (v: string | number | Date) => formatDate(v);

/** "Today, 11:30 AM" · "Fri, Oct 30, 10:00 AM" */
export function slotLabel(slot: string, now: number = DEMO_NOW): string {
  const d = new Date(slot);
  if (dayKey(d) === dayKey(now)) return `Today, ${formatTime(d)}`;
  if (dayKey(d) === dayKey(now + 86_400_000))
    return `Tomorrow, ${formatTime(d)}`;
  return `${formatDate(d)}, ${formatTime(d)}`;
}

export function amountLabel(
  r: Pick<AdminBookingRow, "total_paise" | "is_quote">,
) {
  if (r.total_paise === null) return "No price yet";
  if (r.is_quote) return `Quote ${formatMoney(r.total_paise / 100)} visit`;
  return formatMoney(r.total_paise / 100);
}

export const placeLabel = (l: AdminBookingRow["location"]) =>
  `${l.society_name} · Tower ${l.tower}, ${l.flat_no}`;

export const cancelReasons = [
  { value: "customer_request", label: "Customer asked to cancel" },
  { value: "duplicate", label: "Duplicate booking" },
  { value: "unserviceable", label: "Could not be served" },
  { value: "fraud", label: "Suspected fraud" },
  { value: "other", label: "Other" },
] as const;

/** A booking can be canceled until it is done or already canceled. */
export const isCancellable = (s: BookingStatus) =>
  !["paid", "completed", "canceled", "refunded", "disputed"].includes(s);

/** Only a booking with a worker that has not started can be reassigned. */
export const isReassignable = (s: BookingStatus) =>
  s === "assigned" || s === "on_the_way";

/** CSV for the list's Export button (one row per booking on the page). */
export function bookingsCsv(rows: AdminBookingRow[]): string {
  const esc = (v: string) =>
    /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  const head = [
    "Booking",
    "Customer",
    "Society",
    "Category",
    "Slot",
    "Worker",
    "Amount",
    "Status",
  ];
  const body = rows.map((r) =>
    [
      r.ref,
      r.customer.name,
      placeLabel(r.location),
      r.category.name,
      slotLabel(r.slot_start),
      r.worker ?? "Unassigned",
      amountLabel(r),
      statusPill(r.status, r.flag).label,
    ]
      .map(esc)
      .join(","),
  );
  return [head.join(","), ...body].join("\n");
}

/** Browser download of a text file. */
export function downloadText(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface BookingPage {
  items: AdminBookingRow[];
  total: number;
  counts: Record<BookingTab, number>;
}

/** Filters, tab counts and pagination over the static rows (what GET /admin/bookings would return). */
export function queryBookings(
  rows: AdminBookingRow[],
  q: BookingQuery,
): BookingPage {
  const term = (q.q ?? "").toLowerCase().trim();
  const day = 86_400_000;
  const base = rows.filter((r) => {
    if (q.status && r.status !== q.status) return false;
    if (q.category && r.category.slug !== q.category) return false;
    if (
      q.society &&
      !r.location.society_name.toLowerCase().includes(societyName(q.society))
    )
      return false;
    const off = Math.floor((+new Date(r.slot_start) - DEMO_DAY_START) / day);
    if (q.range === "today" && off !== 0) return false;
    if (q.range === "tomorrow" && off !== 1) return false;
    if (q.range === "last7" && !(off <= 0 && off >= -7)) return false;
    if (term) {
      const hay = [
        r.ref,
        r.customer.name,
        r.customer.phone,
        r.worker ?? "",
        r.location.society_name,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });
  const counts: Record<BookingTab, number> = {
    all: base.length,
    finding: 0,
    assigned: 0,
    in_progress: 0,
    done: 0,
    canceled: 0,
  };
  for (const r of base) counts[tabOf(r.status)] += 1;
  const tab = q.tab ?? "all";
  const matched =
    tab === "all" ? base : base.filter((r) => tabOf(r.status) === tab);
  const size = q.page_size ?? 10;
  const page = q.page ?? 1;
  return {
    items: matched.slice((page - 1) * size, page * size),
    total: matched.length,
    counts,
  };
}

const societyName = (id: string) =>
  (societyOptions.find((o) => o.value === id)?.label ?? id).toLowerCase();

/** Cancel: the late fee applies once a worker is assigned unless waived (waiving needs a note). */
export function applyCancel(
  b: BookingDetail,
  a: {
    reason_code: CancelReason;
    note: string | null;
    waive_fee: boolean;
    waive_note: string;
  },
  now: number = DEMO_NOW,
): BookingDetail {
  const at = new Date(now).toISOString();
  const fee = b.worker && !a.waive_fee ? 5000 : 0;
  const label = cancelReasons.find((r) => r.value === a.reason_code)?.label;
  return {
    ...b,
    status: "canceled",
    flag: null,
    cancellation: {
      reason_code: a.reason_code,
      note: a.note,
      fee_paise: fee,
      canceled_by: `${demoUser.full_name} (ops)`,
      at,
    },
    events: [
      ...b.events.filter((e) => e.state === "done"),
      {
        at,
        label: "Canceled",
        detail: `${demoUser.full_name}: ${label}`,
        state: "done",
      },
    ],
    audit: [
      ...b.audit,
      {
        id: `au-${b.id}-c`,
        at,
        actor: demoUser.full_name,
        action: `Canceled booking: ${label}${a.waive_fee ? ` (fee waived: ${a.waive_note})` : ""}`,
      },
    ],
  };
}

export function applyReassign(
  b: BookingDetail,
  to: ReassignCandidate,
  reason: string,
  now: number = DEMO_NOW,
): BookingDetail {
  if (!b.worker) return b;
  const at = new Date(now).toISOString();
  return {
    ...b,
    flag: null,
    worker: {
      ...b.worker,
      id: to.partner_id,
      name: to.name,
      rating: to.rating,
      phone: b.worker.phone,
    },
    audit: [
      ...b.audit,
      {
        id: `au-${b.id}-r${b.audit.length}`,
        at,
        actor: demoUser.full_name,
        action: `Reassigned from ${b.worker.name} to ${to.name}: ${reason}`,
      },
    ],
  };
}

export function applyNote(
  b: BookingDetail,
  body: string,
  now: number = DEMO_NOW,
): BookingDetail {
  const at = new Date(now).toISOString();
  return {
    ...b,
    notes: [
      ...b.notes,
      {
        id: `n-${b.notes.length + 1}`,
        body,
        author: `${demoUser.full_name} (ops)`,
        at,
      },
    ],
  };
}
