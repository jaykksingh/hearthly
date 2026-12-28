import { DAY, DEMO_DAY_START, HOUR, MIN, iso } from "@/features/ops/demo";
import type {
  AdminBookingRow,
  BookingDetail,
  BookingFlag,
  BookingStatus,
  BookingTab,
  CancelReason,
  ReassignCandidate,
  TimelineEvent,
} from "./types";

const t00 = DEMO_DAY_START;

/* ------------------------------------------------------------------ */
/* Reference data                                                      */
/* ------------------------------------------------------------------ */

export const SOCIETIES = [
  { id: "soc-gaur2", name: "Gaur City 2", area: "Sector 16C" },
  { id: "soc-ace", name: "Ace Divino", area: "Sector 1" },
  { id: "soc-eco", name: "Supertech Eco Village 2", area: "Sector 19" },
  { id: "soc-pan", name: "Panchsheel Greens 2", area: "Sector 16B" },
  { id: "soc-mah", name: "Mahagun Mywoods", area: "Sector 16C" },
  { id: "soc-bhu", name: "Bhutani Cherry County", area: "Sector 1" },
];

export const CATS: Record<
  string,
  { name: string; amounts: number[]; quote?: boolean; workers: string[] }
> = {
  "house-help": {
    name: "House help",
    amounts: [120, 160, 180, 200],
    workers: [
      "Kamla Devi",
      "Babli Devi",
      "Sunita Devi",
      "Rekha Devi",
      "Geeta Kumari",
    ],
  },
  cook: {
    name: "Cook",
    amounts: [180, 280, 360],
    workers: ["Sunita", "Pooja Kumari", "Meena Rawat", "Lakshmi Bai"],
  },
  electrician: {
    name: "Electrician",
    amounts: [149, 199, 249, 399],
    workers: ["Ramesh Kumar", "Sunil Sharma", "Deepak Chauhan", "Vinod Pal"],
  },
  plumber: {
    name: "Plumber",
    amounts: [149, 199, 299],
    workers: ["Imran Ali", "Imran Khan", "Rakesh Paswan", "Satish Tyagi"],
  },
  carpenter: {
    name: "Carpenter",
    amounts: [199, 399, 599],
    workers: ["Mohd. Arif", "Jitender Singh", "Hari Om"],
  },
  painter: {
    name: "Painter",
    amounts: [99],
    quote: true,
    workers: ["Dinesh Kumar", "Pappu Lal", "Anil Verma"],
  },
  mason: {
    name: "Mason and helpers",
    amounts: [1800, 2350, 3350],
    workers: ["Suresh Yadav +2", "Bhola Prasad +1", "Ram Avtar +2"],
  },
  "party-helper": {
    name: "Party helper",
    amounts: [600, 900, 1200],
    workers: ["Nitin Rawat", "Sagar Bisht", "Ajay Kumar"],
  },
};
export const CAT_KEYS = Object.keys(CATS);

export const CUSTOMERS = [
  "Meera Joshi",
  "Anita Sharma",
  "Vikram Rao",
  "Neha Gupta",
  "Rohit Malhotra",
  "Sunita Verma",
  "Karan Mehta",
  "Pooja Singh",
  "Amit Tiwari",
  "Divya Nair",
  "Rahul Verma",
  "Sanjay Mehta",
  "Priya Nair",
  "Ishita Kapoor",
  "Arjun Bansal",
  "Kavita Arora",
  "Manish Saxena",
  "Shalini Pandey",
  "Tarun Khanna",
  "Ritu Bhatia",
  "Gaurav Chopra",
  "Nidhi Agarwal",
  "Harsh Vardhan",
  "Swati Mishra",
];

const phoneOf = (i: number) =>
  `+9198${String(10000000 + ((i * 7919) % 89999999)).padStart(8, "0")}`;
/* ------------------------------------------------------------------ */
/* Bookings store                                                      */
/* ------------------------------------------------------------------ */

interface MBooking {
  num: number;
  status: BookingStatus;
  flag: BookingFlag | null;
  cat: string;
  customerIdx: number;
  society: number;
  tower: string;
  flat: string;
  slotOffsetMin: number; // from today 00:00 IST
  worker: string | null;
  amount: number; // rupees
  idx: number;
  notes: BookingDetail["notes"];
  audit: BookingDetail["audit"];
  cancellation: BookingDetail["cancellation"];
  workerId: string | null;
  refunded_paise: number;
}

const GROUP_OF: Record<string, BookingTab> = {
  requested: "finding",
  finding_worker: "finding",
  unfilled: "finding",
  substitute_pending: "finding",
  quote_pending: "finding",
  quote_received: "finding",
  assigned: "assigned",
  on_the_way: "in_progress",
  arrived: "in_progress",
  in_progress: "in_progress",
  awaiting_payment: "in_progress",
  disputed: "in_progress",
  paid: "done",
  completed: "done",
  canceled: "canceled",
  refunded: "canceled",
};
export const tabOf = (s: BookingStatus): BookingTab => GROUP_OF[s] ?? "all";

type Hand = [
  num: number,
  customer: string,
  soc: number,
  tower: string,
  flat: string,
  cat: string,
  slotMin: number,
  worker: string | null,
  amount: number,
  status: BookingStatus,
  flag?: BookingFlag,
];
const H = (h: number, m = 0) => h * 60 + m;
const HAND: Hand[] = [
  [48213, "Meera Joshi", 2, "C", "803", "cook", H(7), null, 180, "unfilled"],
  [
    48217,
    "Anita Sharma",
    0,
    "B",
    "1204",
    "electrician",
    H(11, 30),
    "Ramesh Kumar",
    249,
    "in_progress",
  ],
  [
    48209,
    "Vikram Rao",
    0,
    "A",
    "1102",
    "plumber",
    H(10, 30),
    "Imran Ali",
    149,
    "assigned",
    "worker_late",
  ],
  [
    48201,
    "Neha Gupta",
    1,
    "D",
    "502",
    "house-help",
    H(9),
    "Kamla Devi",
    160,
    "completed",
  ],
  [
    48198,
    "Rohit Malhotra",
    5,
    "F",
    "1507",
    "mason",
    H(8),
    "Suresh Yadav +2",
    3350,
    "in_progress",
    "bill_disputed",
  ],
  [
    48190,
    "Sunita Verma",
    1,
    "A",
    "304",
    "cook",
    H(7),
    "Sunita",
    360,
    "completed",
  ],
  [
    48224,
    "Karan Mehta",
    3,
    "B",
    "901",
    "electrician",
    H(15),
    "Sunil Sharma",
    199,
    "assigned",
  ],
  [
    48226,
    "Pooja Singh",
    4,
    "C",
    "1210",
    "painter",
    24 * 60 + H(10),
    "Dinesh Kumar",
    99,
    "assigned",
  ],
  [
    48180,
    "Amit Tiwari",
    2,
    "A",
    "706",
    "carpenter",
    H(9, 30),
    "Mohd. Arif",
    0,
    "canceled",
  ],
  [
    48173,
    "Divya Nair",
    0,
    "C",
    "1001",
    "house-help",
    H(8),
    "Babli Devi",
    120,
    "completed",
  ],
];

const QUOTA: Record<string, number> = {
  finding: 4,
  assigned: 61,
  in_progress: 38,
  done: 153,
  canceled: 12,
};
const STATUSES_OF: Record<string, BookingStatus[]> = {
  finding: ["finding_worker", "finding_worker", "unfilled", "requested"],
  assigned: ["assigned"],
  in_progress: [
    "in_progress",
    "on_the_way",
    "arrived",
    "awaiting_payment",
    "in_progress",
  ],
  done: ["completed", "paid", "completed"],
  canceled: ["canceled", "canceled", "refunded"],
};

function seedBookings(): MBooking[] {
  const out: MBooking[] = [];
  const used: Record<string, number> = {};
  HAND.forEach((h, i) => {
    const [
      num,
      customer,
      soc,
      tower,
      flat,
      cat,
      slot,
      worker,
      amount,
      status,
      flag,
    ] = h;
    const g = GROUP_OF[status];
    used[g] = (used[g] ?? 0) + 1;
    out.push({
      num,
      status,
      flag: flag ?? null,
      cat,
      customerIdx: Math.max(0, CUSTOMERS.indexOf(customer)),
      society: soc,
      tower,
      flat,
      slotOffsetMin: slot,
      worker,
      amount,
      idx: i,
      notes: [],
      audit: [],
      cancellation: null,
      workerId: worker ? `pw-${num}` : null,
      refunded_paise: 0,
    });
  });
  // Quotas for the remaining rows, interleaved deterministically.
  const pool: string[] = [];
  for (const g of Object.keys(QUOTA)) {
    for (let k = 0; k < QUOTA[g] - (used[g] ?? 0); k++) pool.push(g);
  }
  // Deterministic shuffle (LCG).
  let seed = 48172;
  const rnd = () =>
    (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  pool.forEach((g, k) => {
    const i = HAND.length + k;
    const num = 48172 - k;
    const cat = CAT_KEYS[(k * 3) % CAT_KEYS.length];
    const c = CATS[cat];
    const sts = STATUSES_OF[g];
    const status = sts[k % sts.length];
    let day = 0;
    if (g === "done" || g === "canceled")
      day = k % 5 === 0 ? -((k % 6) + 1) : 0;
    if ((g === "assigned" || g === "finding") && k % 9 === 0) day = 1;
    const slot = day * 24 * 60 + H(7 + ((k * 7) % 12), k % 2 ? 30 : 0);
    const worker = g === "finding" ? null : c.workers[k % c.workers.length];
    const amount = status === "canceled" ? 0 : c.amounts[k % c.amounts.length];
    out.push({
      num,
      status,
      flag: status === "assigned" && k % 11 === 0 ? "worker_late" : null,
      cat,
      customerIdx: (k * 7 + 3) % CUSTOMERS.length,
      society: k % SOCIETIES.length,
      tower: "ABCDEF"[k % 6],
      flat: String(101 + ((k * 37) % 14) * 100 + (k % 9)),
      slotOffsetMin: slot,
      worker,
      amount,
      idx: i,
      notes: [],
      audit: [],
      cancellation: null,
      workerId: worker ? `pw-${num}` : null,
      refunded_paise: 0,
    });
  });
  return out;
}

const store: MBooking[] = seedBookings();

export const rowOf = (b: MBooking, t0: number): AdminBookingRow => {
  const c = CATS[b.cat];
  const soc = SOCIETIES[b.society];
  return {
    id: `bk-${b.num}`,
    ref: `BK-${b.num}`,
    status: b.status,
    flag: b.flag,
    category: { slug: b.cat, name: c.name },
    customer: {
      id: `cu-${b.customerIdx}`,
      name: CUSTOMERS[b.customerIdx],
      phone: phoneOf(b.customerIdx),
    },
    location: { society_name: soc.name, tower: b.tower, flat_no: b.flat },
    slot_start: iso(t0 + b.slotOffsetMin * MIN),
    total_paise: b.amount * 100,
    is_quote: !!c.quote,
    worker: b.worker,
    created_at: iso(
      t0 + b.slotOffsetMin * MIN - (2 + (b.idx % 9)) * HOUR - b.idx * MIN,
    ),
  };
};
/* ---------- Detail ---------- */

const STAGE: Partial<Record<BookingStatus, number>> = {
  requested: 0,
  quote_pending: 0,
  quote_received: 0,
  finding_worker: 1,
  unfilled: 1,
  substitute_pending: 1,
  assigned: 2,
  on_the_way: 3,
  arrived: 4,
  in_progress: 4,
  disputed: 4,
  awaiting_payment: 5,
  paid: 6,
  completed: 6,
};

function eventsOf(b: MBooking, t0: number): TimelineEvent[] {
  const slot = t0 + b.slotOffsetMin * MIN;
  const cust =
    CUSTOMERS[b.customerIdx].split(" ")[0] +
    " " +
    CUSTOMERS[b.customerIdx].split(" ")[1];
  const worker = b.worker ?? "a worker";
  const trade = CATS[b.cat].name.toLowerCase();
  if (b.status === "canceled" || b.status === "refunded") {
    const ev: TimelineEvent[] = [
      {
        at: iso(slot - 14 * HOUR),
        label: "Booked",
        detail: `by ${cust} in the app`,
        state: "done",
      },
    ];
    if (b.worker)
      ev.push({
        at: iso(slot - 13 * HOUR),
        label: "Assigned",
        detail: `${worker} accepted`,
        state: "done",
      });
    ev.push({
      at: b.cancellation?.at ?? iso(slot - 3 * HOUR),
      label: "Canceled",
      detail: b.cancellation
        ? `${b.cancellation.canceled_by}: ${reasonText(b.cancellation.reason_code)}`
        : "Canceled by the customer",
      state: "done",
    });
    if (b.status === "refunded")
      ev.push({
        at: iso(slot - 2 * HOUR),
        label: "Refunded",
        detail: "Full amount returned by UPI",
        state: "done",
      });
    return ev;
  }
  const stage = STAGE[b.status] ?? 0;
  const isQuote = !!CATS[b.cat].quote;
  const steps: [string, string, number][] = [
    ["Booked", `by ${cust} in the app`, -14 * 60],
    [
      "Offered",
      b.worker
        ? `to 3 ${trade}s, ${worker} accepted`
        : `to 5 ${trade}s, no one has accepted yet`,
      -13 * 60,
    ],
    ["On the way", b.worker ? "gate code sent on WhatsApp" : "", -25],
    ["Arrived", "start OTP confirmed by customer", 0],
  ];
  const ev: TimelineEvent[] = [];
  ev.push({
    at: iso(slot + steps[0][2] * MIN),
    label: "Booked",
    detail: steps[0][1],
    state: "done",
  });
  if (stage >= 2) {
    ev.push({
      at: iso(slot + steps[1][2] * MIN),
      label: "Offered",
      detail: steps[1][1],
      state: "done",
    });
  } else {
    ev.push({
      at: iso(slot + steps[1][2] * MIN),
      label: "Finding a worker",
      detail: steps[1][1],
      state: "current",
    });
  }
  if (stage >= 3)
    ev.push({
      at: iso(slot + steps[2][2] * MIN),
      label: "On the way",
      detail: steps[2][1],
      state: "done",
    });
  if (stage >= 4)
    ev.push({
      at: iso(slot - 2 * MIN),
      label: "Arrived",
      detail: steps[3][1],
      state: "done",
    });
  if (b.num === 48217)
    ev.push({
      at: iso(slot + 10 * MIN),
      label: "Material bill uploaded",
      detail: "waiting for customer approval",
      state: "current",
    });
  if (stage >= 5 && b.num !== 48217)
    ev.push({
      at: iso(slot + 55 * MIN),
      label: "Job done",
      detail: isQuote ? "site visit complete" : "waiting for customer payment",
      state: "done",
    });
  if (stage >= 6)
    ev.push({
      at: iso(slot + 65 * MIN),
      label: "Paid",
      detail: "UPI payment received, payout queued",
      state: "done",
    });
  if (stage < 6)
    ev.push({
      at: null,
      label: "Job done, customer pays by UPI, same-day payout to worker",
      detail: "",
      state: "upcoming",
    });
  return ev;
}

export const reasonText = (r: CancelReason) =>
  ({
    customer_request: "customer asked to cancel",
    duplicate: "duplicate booking",
    unserviceable: "could not be served",
    fraud: "suspected fraud",
    other: "other reason",
  })[r];

export function detailOf(b: MBooking): BookingDetail {
  const t0 = t00;
  const row = rowOf(b, t0);
  const soc = SOCIETIES[b.society];
  const c = CATS[b.cat];
  const slot = t0 + b.slotOffsetMin * MIN;
  const stage = STAGE[b.status] ?? 0;
  const has48217 = b.num === 48217;
  const materials: BookingDetail["materials"] = has48217
    ? {
        status: "waiting_customer",
        shop: "Sharma Electricals",
        items: [
          { name: "Ceiling fan regulator", price_paise: 26000 },
          { name: "Copper wire, 2 m", price_paise: 9000 },
        ],
        total_paise: 35000,
        note: "Paid at cost, no markup. Shop rate check: within 5% of local rate.",
      }
    : b.flag === "bill_disputed"
      ? {
          status: "disputed",
          shop: "Gupta Building Material",
          items: [
            { name: "Cement, 10 bags", price_paise: 95000 },
            { name: "Sand, 1 load", price_paise: 50000 },
          ],
          total_paise: 145000,
          note: "Customer disputes the bill. Sent to the disputes queue.",
        }
      : null;
  const paid = stage >= 6;
  const matPaise = materials?.total_paise ?? 0;
  const worker: BookingDetail["worker"] = b.worker
    ? {
        id: b.workerId ?? `pw-${b.num}`,
        assignment_id: `as-${b.num}`,
        name: b.worker,
        trade: c.name,
        rating: 4.4 + (b.num % 6) / 10,
        jobs: 40 + ((b.num * 13) % 300),
        tier: b.num % 3 === 0 ? "Standard" : "Skilled",
        police_verified: true,
        upi_masked: `${b.worker
          .replace(/[^a-z]/gi, "")
          .slice(0, 5)
          .toLowerCase()}•••@okbank`,
        phone: phoneOf(b.num),
      }
    : null;
  if (has48217 && worker) {
    worker.rating = 4.8;
    worker.jobs = 312;
    worker.upi_masked = "ramesh•••@okbank";
  }
  const audit = [
    {
      id: `au-${b.num}-1`,
      at: iso(slot - 14 * HOUR),
      actor: "System",
      action: "Booking created from the customer app",
    },
    ...(b.worker
      ? [
          {
            id: `au-${b.num}-2`,
            at: iso(slot - 13 * HOUR),
            actor: "Dispatch",
            action: `Offer accepted by ${b.worker}`,
          },
        ]
      : []),
    ...b.audit,
  ];
  return {
    id: row.id,
    ref: row.ref,
    status: b.status,
    flag: b.flag,
    category: row.category,
    title: has48217 ? "Ceiling fan fitting" : c.name,
    slot_start: row.slot_start,
    created_at: row.created_at,
    customer: {
      id: row.customer.id,
      name: row.customer.name,
      phone: row.customer.phone,
      address: `Tower ${b.tower} · Flat ${b.flat}, ${soc.name}, Greater Noida West`,
      bookings_count: 14 - (b.customerIdx % 9),
      since: iso(t0 - (140 - (b.customerIdx % 30)) * DAY),
    },
    worker,
    events: eventsOf(b, t0),
    materials,
    payment: {
      job_paise: b.amount * 100,
      materials_paise: matPaise,
      tip_paise: paid && b.num % 4 === 0 ? 3000 : 0,
      upi_reference: paid
        ? `6304${String(18227100 + b.num).padStart(8, "0")}`
        : null,
      payout_status:
        b.status === "canceled"
          ? "none"
          : paid
            ? b.num % 7 === 0
              ? "failed"
              : "sent"
            : "queued",
      platform_fee_pct: 15,
      refunded_paise: b.refunded_paise,
    },
    gate_code:
      stage >= 3 && stage < 6
        ? {
            code: has48217 ? "4821" : String(1000 + ((b.num * 31) % 9000)),
            sent_at: iso(slot - 25 * MIN),
            channel: "WhatsApp",
          }
        : null,
    cancellation: b.cancellation,
    notes: has48217
      ? [
          {
            id: "n-seed",
            body: "Customer asked for a branded regulator. Worker told her the price difference before buying.",
            author: "Priya (ops)",
            at: iso(slot + 12 * MIN),
          },
          ...b.notes,
        ]
      : b.notes,
    audit,
  };
}

const POOL: Record<string, string[]> = {
  electrician: [
    "Sunil Sharma",
    "Deepak Chauhan",
    "Vinod Pal",
    "Ramesh Kumar",
    "Ajit Negi",
  ],
  plumber: ["Imran Ali", "Rakesh Paswan", "Satish Tyagi", "Imran Khan"],
  cook: ["Pooja Kumari", "Meena Rawat", "Lakshmi Bai", "Geeta"],
};
export function candidatesFor(b: MBooking): ReassignCandidate[] {
  const names = POOL[b.cat] ?? CATS[b.cat].workers;
  return names
    .filter((n) => n !== b.worker)
    .map((n, i) => ({
      partner_id: `pc-${b.cat}-${i}`,
      name: n,
      trade: CATS[b.cat].name,
      rating: 4.3 + ((i * 3) % 6) / 10,
      distance_km: 0.8 + i * 0.9,
      load_today: i % 3,
      available: i !== 2,
    }));
}

/** All 268 demo bookings as list rows, in list order. */
export const BOOKINGS: AdminBookingRow[] = store.map((b) => rowOf(b, t00));

/** Detail for one booking id like "bk-48217", or null. Fresh object on each call. */
export function getBookingDetail(id: string): BookingDetail | null {
  const b = store.find((x) => `bk-${x.num}` === id);
  return b ? detailOf(b) : null;
}

export function getReassignCandidates(id: string): ReassignCandidate[] {
  const b = store.find((x) => `bk-${x.num}` === id);
  return b ? candidatesFor(b) : [];
}
