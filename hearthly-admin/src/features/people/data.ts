import { DEMO_NOW } from "@/lib/demo-user";
/**
 * Static dummy data for the people and places screens: customers, workers,
 * field camps and societies (Greater Noida West). Plain typed constants, no
 * API. Dates are offsets from "now" so the pages always look current.
 */
import type {
  Camp,
  CampRegistration,
  CampStatus,
  CustomerDetail,
  CustomerListItem,
  CustomerRisk,
  GateApproval,
  RwaStatus,
  Society,
  StaffNote,
  Trade,
  WorkerDetail,
  WorkerListItem,
  WorkerStatus,
  WorkerTier,
  CheckStatus,
} from "./types";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
export const NOW = DEMO_NOW;
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

const id = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

/* ---------------------------------- societies --------------------------------- */

interface SocSeed {
  name: string;
  sector: string;
  towers: number;
  flats: number;
  gate: GateApproval;
  customers: number;
  workers: number;
  rwa: RwaStatus;
  contact: [string, string, string, string] | null;
}

const socSeeds: SocSeed[] = [
  {
    name: "Prestige Lakeside",
    sector: "Sector 1",
    towers: 14,
    flats: 1200,
    gate: "gate_code",
    customers: 86,
    workers: 41,
    rwa: "partnered",
    contact: [
      "Mr. Khanna",
      "RWA secretary",
      "+919810010245",
      "Prefers WhatsApp after 6:00 PM",
    ],
  },
  {
    name: "Gaur Heights",
    sector: "Sector 4",
    towers: 22,
    flats: 2100,
    gate: "guard_calls",
    customers: 64,
    workers: 33,
    rwa: "partnered",
    contact: [
      "Mrs. Bansal",
      "RWA president",
      "+919810022871",
      "Calls before 11:00 AM",
    ],
  },
  {
    name: "Ajnara Greens",
    sector: "Sector 16",
    towers: 9,
    flats: 760,
    gate: "gate_app",
    customers: 41,
    workers: 19,
    rwa: "in_talks",
    contact: [
      "Mr. Tyagi",
      "RWA treasurer",
      "+919810031564",
      "Email or WhatsApp",
    ],
  },
  {
    name: "Supertech Eco Village",
    sector: "Sector 1",
    towers: 18,
    flats: 1650,
    gate: "gate_code",
    customers: 37,
    workers: 24,
    rwa: "not_contacted",
    contact: null,
  },
  {
    name: "Panchsheel Greens",
    sector: "Sector 16 B",
    towers: 12,
    flats: 1000,
    gate: "guard_calls",
    customers: 29,
    workers: 17,
    rwa: "partnered",
    contact: ["Mr. Rawat", "RWA secretary", "+919810045520", "Prefers calls"],
  },
  {
    name: "Mahagun Mywoods",
    sector: "Sector 16 C",
    towers: 16,
    flats: 1800,
    gate: "gate_app",
    customers: 22,
    workers: 15,
    rwa: "declined",
    contact: [
      "Mr. Saxena",
      "RWA president",
      "+919810058831",
      "Do not call after 7:00 PM",
    ],
  },
  {
    name: "Amrapali Leisure Valley",
    sector: "Sector 2",
    towers: 20,
    flats: 1500,
    gate: "gate_code",
    customers: 18,
    workers: 12,
    rwa: "in_talks",
    contact: [
      "Mrs. Gupta",
      "Facility manager",
      "+919810067712",
      "Weekdays 10 to 5",
    ],
  },
  {
    name: "Arihant Arden",
    sector: "Sector 1",
    towers: 8,
    flats: 640,
    gate: "guard_calls",
    customers: 14,
    workers: 9,
    rwa: "not_contacted",
    contact: null,
  },
  {
    name: "Galaxy Vega",
    sector: "Sector 2",
    towers: 11,
    flats: 880,
    gate: "gate_app",
    customers: 12,
    workers: 8,
    rwa: "in_talks",
    contact: ["Mr. Chauhan", "RWA secretary", "+919810071940", "WhatsApp only"],
  },
  {
    name: "SKA Greenarch",
    sector: "Sector 4",
    towers: 7,
    flats: 520,
    gate: "gate_code",
    customers: 9,
    workers: 7,
    rwa: "not_contacted",
    contact: null,
  },
  {
    name: "Saya Zion",
    sector: "Sector 4",
    towers: 10,
    flats: 780,
    gate: "guard_calls",
    customers: 8,
    workers: 6,
    rwa: "declined",
    contact: ["Mr. Bhatia", "RWA president", "+919810089003", "Email only"],
  },
  {
    name: "Mahagun Mascot",
    sector: "Sector 4",
    towers: 6,
    flats: 450,
    gate: "gate_app",
    customers: 6,
    workers: 5,
    rwa: "partnered",
    contact: [
      "Mrs. Kapoor",
      "RWA secretary",
      "+919810093327",
      "Prefers WhatsApp",
    ],
  },
];

function mkSociety(s: SocSeed, i: number): Society {
  return {
    id: id("50c1e700", i + 1),
    name: s.name,
    sector: `${s.sector}, Greater Noida West`,
    towers: s.towers,
    flats: s.flats,
    gate_approval: s.gate,
    active_customers: s.customers,
    worker_coverage: s.workers,
    rwa_status: s.rwa,
    contact_name: s.contact?.[0] ?? null,
    contact_role: s.contact?.[1] ?? null,
    contact_phone: s.contact?.[2] ?? null,
    contact_pref: s.contact?.[3] ?? null,
    gate_rules: {
      entry:
        s.gate === "gate_code"
          ? "Main gate only, 6:00 AM to 8:00 PM"
          : "Main gate or service gate, 6:00 AM to 9:00 PM",
      worker_id: "Guard checks the Hearthly Partner ID card",
      tools: "Toolbox allowed, drills need a resident note",
      service_lift: "Service lift after 10:00 AM",
    },
    notes:
      s.rwa === "partnered"
        ? [
            {
              date: iso(-20 * DAY),
              text: "RWA agreed to list Hearthly as a verified service on the notice board.",
            },
            {
              date: iso(-12 * DAY),
              text: "Camp request for the clubhouse lawn. Awaiting date confirmation.",
            },
          ]
        : [],
  };
}

export const SOCIETIES: Society[] = socSeeds.map(mkSociety);

/* ------------------------------------ camps ----------------------------------- */

export const ymd = (offsetDays: number) => {
  const d = new Date(NOW + offsetDays * DAY + 5.5 * HOUR);
  return d.toISOString().slice(0, 10);
};
export const campStatus = (
  c: Pick<Camp, "booked" | "capacity" | "date">,
  cancelled = false,
): CampStatus => {
  if (cancelled) return "cancelled";
  if (c.date < ymd(0)) return "completed";
  if (c.booked >= c.capacity) return "full";
  if (c.booked / c.capacity >= 0.8) return "filling_up";
  return "open";
};

export const CAMPS: Camp[] = [
  {
    id: id("ca0b0000", 1),
    date: ymd(2),
    start_time: "09:00",
    end_time: "15:00",
    venue: "Prestige Lakeside clubhouse lawn",
    area: "Sector 1, Greater Noida West",
    capacity: 30,
    booked: 26,
    trades: ["electrician", "plumber", "carpenter"],
    status: "filling_up",
  },
  {
    id: id("ca0b0000", 2),
    date: ymd(9),
    start_time: "09:00",
    end_time: "15:00",
    venue: "Gaur Heights community hall",
    area: "Sector 4, Greater Noida West",
    capacity: 30,
    booked: 11,
    trades: ["mason", "painter", "cook"],
    status: "open",
  },
  {
    id: id("ca0b0000", 3),
    date: ymd(16),
    start_time: "10:00",
    end_time: "14:00",
    venue: "Ajnara Greens gate lawn",
    area: "Sector 16, Greater Noida West",
    capacity: 12,
    booked: 12,
    trades: ["house_help", "cook"],
    status: "full",
  },
  {
    id: id("ca0b0000", 4),
    date: ymd(-5),
    start_time: "09:00",
    end_time: "15:00",
    venue: "Panchsheel Greens clubhouse",
    area: "Sector 16 B, Greater Noida West",
    capacity: 24,
    booked: 22,
    trades: ["electrician", "plumber"],
    status: "completed",
  },
];

type RegSeed = [
  string,
  string,
  Trade,
  string,
  CampRegistration["status"],
  WorkerTier,
];
const regSeeds: Record<number, RegSeed[]> = {
  0: [
    [
      "Mohd. Arif",
      "+919512012290",
      "carpenter",
      "9:00 AM",
      "confirmed",
      "helper",
    ],
    [
      "Imran Khan",
      "+919890090412",
      "plumber",
      "9:30 AM",
      "confirmed",
      "helper",
    ],
    [
      "Sunil Sharma",
      "+919812345611",
      "electrician",
      "10:00 AM",
      "waiting",
      "helper",
    ],
    [
      "Vikram Singh",
      "+919966066021",
      "electrician",
      "10:30 AM",
      "confirmed",
      "helper",
    ],
    [
      "Rakesh Paswan",
      "+919812345722",
      "carpenter",
      "11:00 AM",
      "retest",
      "helper",
    ],
  ],
  1: [
    [
      "Dinesh Kumar",
      "+919812345833",
      "painter",
      "9:00 AM",
      "confirmed",
      "helper",
    ],
    ["Suresh Yadav", "+919810055103", "mason", "9:30 AM", "waiting", "helper"],
    [
      "Pooja Kumari",
      "+919812345944",
      "cook",
      "10:00 AM",
      "confirmed",
      "helper",
    ],
  ],
  2: [
    ["Geeta Devi", "+919812346055", "cook", "10:00 AM", "confirmed", "helper"],
  ],
  3: [
    [
      "Ramesh Kumar",
      "+919898041207",
      "electrician",
      "9:00 AM",
      "checked_in",
      "helper",
    ],
    [
      "Anil Chauhan",
      "+919812346166",
      "plumber",
      "9:30 AM",
      "no_show",
      "helper",
    ],
  ],
};

function buildRegs(): CampRegistration[] {
  const regs: CampRegistration[] = [];
  Object.entries(regSeeds).forEach(([ci, rows]) =>
    rows.forEach((r, i) =>
      regs.push({
        id: id("0e600000", Number(ci) * 100 + i + 1),
        camp_id: CAMPS[Number(ci)].id,
        worker_name: r[0],
        phone: r[1],
        trade: r[2],
        slot: r[3],
        status: r[4],
        tier: r[5],
        result: null,
      }),
    ),
  );
  return regs;
}
export const REGISTRATIONS: CampRegistration[] = buildRegs();

/* ------------------------------------ workers ---------------------------------- */

type WSeed = [
  string,
  Trade,
  WorkerTier,
  number | null,
  number,
  number,
  WorkerStatus,
  CheckStatus,
  "verified" | "not_added" | "payout_failed",
  boolean,
  number,
  "hi" | "en" | "both",
];
// name, trade, tier, rating, jobs, lastActiveHoursAgo, status, police, upi, online, homeKm, language
const wSeeds: WSeed[] = [
  [
    "Ramesh Kumar",
    "electrician",
    "full",
    4.8,
    312,
    0,
    "active",
    "passed",
    "verified",
    true,
    2,
    "both",
  ],
  [
    "Sanjay Verma",
    "electrician",
    "full",
    4.6,
    188,
    3,
    "active",
    "passed",
    "verified",
    false,
    4,
    "hi",
  ],
  [
    "Vikram Singh",
    "electrician",
    "helper",
    4.4,
    41,
    0,
    "active",
    "passed",
    "verified",
    true,
    3,
    "hi",
  ],
  [
    "Sunita Devi",
    "cook",
    "full",
    4.9,
    526,
    2,
    "active",
    "passed",
    "verified",
    false,
    1,
    "hi",
  ],
  [
    "Rekha Devi",
    "cook",
    "full",
    4.7,
    203,
    0,
    "active",
    "passed",
    "verified",
    true,
    2,
    "hi",
  ],
  [
    "Imran Khan",
    "plumber",
    "helper",
    null,
    0,
    1,
    "waiting_verification",
    "pending",
    "not_added",
    false,
    5,
    "hi",
  ],
  [
    "Mohd. Arif",
    "carpenter",
    "helper",
    null,
    0,
    24,
    "skill_test_due",
    "passed",
    "verified",
    false,
    4,
    "hi",
  ],
  [
    "Suresh Yadav",
    "mason",
    "helper",
    null,
    0,
    72,
    "waiting_verification",
    "pending",
    "verified",
    false,
    6,
    "hi",
  ],
  [
    "Kavita Rani",
    "house_help",
    "full",
    3.9,
    97,
    168,
    "suspended",
    "passed",
    "payout_failed",
    false,
    3,
    "hi",
  ],
  [
    "Pooja Kumari",
    "cook",
    "helper",
    4.5,
    22,
    5,
    "active",
    "passed",
    "verified",
    false,
    2,
    "both",
  ],
  [
    "Dinesh Kumar",
    "painter",
    "full",
    4.3,
    76,
    0,
    "active",
    "passed",
    "verified",
    true,
    7,
    "hi",
  ],
  [
    "Babli Devi",
    "house_help",
    "helper",
    4.2,
    31,
    9,
    "active",
    "passed",
    "verified",
    false,
    2,
    "hi",
  ],
  [
    "Rakesh Paswan",
    "helper",
    "helper",
    null,
    0,
    48,
    "waiting_verification",
    "pending",
    "not_added",
    false,
    8,
    "hi",
  ],
  [
    "Anil Chauhan",
    "plumber",
    "full",
    4.1,
    143,
    6,
    "active",
    "passed",
    "verified",
    false,
    3,
    "en",
  ],
  [
    "Geeta Devi",
    "cook",
    "helper",
    4.6,
    18,
    0,
    "active",
    "passed",
    "verified",
    true,
    1,
    "hi",
  ],
  [
    "Manoj Tiwari",
    "mason",
    "full",
    4.0,
    119,
    30,
    "active",
    "passed",
    "verified",
    false,
    9,
    "hi",
  ],
  [
    "Lakshmi Nair",
    "cook",
    "full",
    4.8,
    241,
    1,
    "active",
    "passed",
    "verified",
    false,
    2,
    "both",
  ],
  [
    "Pawan Kumar",
    "electrician",
    "full",
    3.8,
    64,
    240,
    "suspended",
    "passed",
    "verified",
    false,
    4,
    "hi",
  ],
  [
    "Deepak Rawat",
    "carpenter",
    "full",
    4.5,
    98,
    4,
    "active",
    "passed",
    "verified",
    false,
    5,
    "hi",
  ],
  [
    "Savita Kumari",
    "house_help",
    "full",
    4.7,
    305,
    0,
    "active",
    "passed",
    "verified",
    true,
    2,
    "hi",
  ],
  [
    "Irfan Ali",
    "plumber",
    "helper",
    4.2,
    29,
    12,
    "active",
    "passed",
    "verified",
    false,
    3,
    "hi",
  ],
  [
    "Jyoti Sharma",
    "party_helper",
    "helper",
    null,
    0,
    6,
    "waiting_verification",
    "pending",
    "verified",
    false,
    4,
    "both",
  ],
  [
    "Harish Gupta",
    "painter",
    "full",
    4.4,
    88,
    2,
    "active",
    "passed",
    "verified",
    false,
    6,
    "hi",
  ],
  [
    "Meena Kumari",
    "cook",
    "full",
    4.6,
    167,
    0,
    "active",
    "passed",
    "verified",
    true,
    3,
    "hi",
  ],
];

export interface MockWorker extends WorkerListItem {
  home_km: number;
  language: "hi" | "en" | "both";
  suspended_reason?: string;
  notes: StaffNote[];
}
const wId = (i: number) => id("0a0a0000", i + 1);
function seedWorkers(): MockWorker[] {
  return wSeeds.map((w, i) => ({
    id: wId(i),
    full_name: w[0],
    phone: `+91${["98", "97", "99", "96", "95"][i % 5]}${String(
      41207 + i * 7391,
    )
      .padStart(5, "0")
      .slice(-5)}${String(10000 + i * 3711).slice(-3)}`.slice(0, 13),
    trade: w[1],
    tier: w[2],
    rating: w[3],
    jobs: w[4],
    last_active_at: iso(-w[5] * HOUR),
    online: w[9],
    police_status: w[7],
    upi_status: w[8],
    status: w[6],
    home_km: w[10],
    language: w[11],
    suspended_reason:
      w[6] === "suspended"
        ? "Repeated no-shows after confirmation (3 in 30 days)."
        : undefined,
    notes:
      i === 0
        ? [
            {
              id: "wn-1",
              body: "Good candidate for the electrician crew lead pilot. Prefers jobs within 3 km of home.",
              author: "Priyanka (Ops)",
              created_at: iso(-23 * DAY),
            },
          ]
        : [],
  }));
}
export const WORKERS: MockWorker[] = seedWorkers();

const rate = (t: Trade) =>
  t === "electrician" ? 199 : t === "plumber" ? 149 : t === "cook" ? 360 : 249;

export function workerDetail(w: MockWorker): WorkerDetail {
  const rated = w.rating !== null;
  const n = w.jobs;
  const five = Math.round(n * 0.84);
  const four = Math.round(n * 0.13);
  const three = Math.round(n * 0.02);
  const jobsMonth = Math.min(38, Math.round(n / 8));
  const customers = [
    "Anita Sharma, Tower B",
    "Rohit Mehta, Tower F",
    "Neha Gupta, Tower A",
    "Vivek Jain, Tower C",
    "Priya Nair, Tower D",
  ];
  const titles = [
    "Ceiling fan fitting",
    "Switch change",
    "MCB repair",
    "Wiring check, 2 rooms",
    "Tap leak (rework)",
  ];
  const jobs: WorkerDetail["jobs"] = n
    ? customers.map((c, i) => ({
        id: `${w.id}-j${i}`,
        at: iso(-(i + (w.online ? 0 : 1)) * DAY),
        title: titles[i],
        customer: c,
        paid:
          i === 0 && w.online
            ? "Today, on completion"
            : i === 4
              ? "₹0 (rework guarantee)"
              : i === 2
                ? `₹${rate(w.trade)} + ₹50 tip`
                : `₹${rate(w.trade) + i * 110}`,
        rating:
          i === 0 && w.online ? null : i === 4 ? null : [5, 5, 4][i % 3] + 0,
        status:
          i === 0 && w.online ? "on_the_way" : i === 4 ? "rework" : "paid",
      }))
    : [];
  return {
    id: w.id,
    full_name: w.full_name,
    phone: w.phone,
    trade: w.trade,
    languages:
      w.language === "both"
        ? ["Hindi", "English"]
        : w.language === "en"
          ? ["English"]
          : ["Hindi"],
    joined_at: iso(-(n ? 600 : 9) * DAY),
    tier: w.tier,
    rating: w.rating,
    jobs_total: n,
    status: w.status,
    suspended_reason: w.suspended_reason,
    online: w.online,
    kpis: {
      jobs_month: jobsMonth,
      jobs_delta: jobsMonth ? 6 : 0,
      earnings_month: jobsMonth * (rate(w.trade) + 360),
      tips_month: jobsMonth * 30,
      on_time_pct: rated ? 96 : 0,
      calloffs: rated ? 1 : 0,
      calloff_note: rated ? "Told us the night before" : "No jobs yet",
    },
    checklist: [
      {
        label: "Aadhaar and photo match",
        status: w.status === "waiting_verification" ? "pending" : "passed",
        detail:
          w.status === "waiting_verification"
            ? "Under review"
            : "Passed Mar 12",
      },
      {
        label: "Police verification",
        status: w.police_status,
        detail:
          w.police_status === "passed"
            ? "Passed Mar 19"
            : "Waiting for station reply",
      },
      {
        label: `${w.trade === "house_help" ? "House help" : w.trade[0].toUpperCase() + w.trade.slice(1)} skill test`,
        status:
          w.status === "skill_test_due"
            ? "pending"
            : w.tier === "full"
              ? "passed"
              : "not_started",
        detail:
          w.tier === "full"
            ? "Passed Apr 5 · Full tier"
            : w.status === "skill_test_due"
              ? "Due at the next camp"
              : "Helper tier until the test is passed",
      },
      {
        label: `UPI ID (${w.full_name.split(" ")[0].toLowerCase().slice(0, 5)}•••@bank)`,
        status:
          w.upi_status === "verified"
            ? "passed"
            : w.upi_status === "payout_failed"
              ? "failed"
              : "not_started",
        detail:
          w.upi_status === "verified"
            ? "Name matches"
            : w.upi_status === "payout_failed"
              ? "Last payout bounced"
              : "Not added",
      },
      { label: "Address proof renewal", status: "due", detail: "Due Mar 2027" },
    ],
    ratings: {
      count: rated ? five + four + three : 0,
      buckets: {
        five,
        four,
        three,
        two_or_less: rated ? Math.max(1, Math.round(n * 0.007)) : 0,
      },
      praise: rated ? ["Neat work", "Explains the fault", "On time"] : [],
      rework_note: rated
        ? `Rework requests: ${Math.max(1, Math.round(n / 100))} in ${n} jobs.`
        : "No ratings yet.",
    },
    insurance: {
      covered: w.status !== "waiting_verification",
      valid_until: "2027-03-31",
      policy_ref: "HP-ACC-" + String(w.id).slice(-4),
    },
    jobs,
    earnings: [0, 1, 2, 3, 4, 5].map((m) => {
      const d = new Date(NOW - m * 30 * DAY);
      const jobsN = n ? Math.max(0, jobsMonth - m * 2 + (m % 2)) : 0;
      return {
        month: d.toLocaleString("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        }),
        jobs: jobsN,
        amount: jobsN * (rate(w.trade) + 360),
        tips: jobsN * 30,
      };
    }),
    documents: [
      {
        kind: "aadhaar",
        label: "Aadhaar (XXXX XXXX 4821)",
        status: w.status === "waiting_verification" ? "pending" : "passed",
        detail: "Uploaded Mar 10",
      },
      {
        kind: "selfie",
        label: "Selfie photo match",
        status: w.status === "waiting_verification" ? "pending" : "passed",
        detail: "Matched 97%",
      },
      {
        kind: "police",
        label: "Police verification form",
        status: w.police_status,
        detail: w.police_status === "passed" ? "Cleared Mar 19" : "Pending",
      },
      {
        kind: "upi",
        label: "UPI ID proof",
        status: w.upi_status === "verified" ? "passed" : "not_started",
        detail:
          w.upi_status === "verified" ? "Name matches Aadhaar" : "Not added",
      },
      {
        kind: "skill",
        label: "Skill test certificate",
        status: w.tier === "full" ? "passed" : "not_started",
        detail: w.tier === "full" ? "Apr 5" : "Not taken",
      },
      {
        kind: "address",
        label: "Address proof",
        status: "due",
        detail: "Renewal due Mar 2027",
      },
    ],
    availability: {
      weekly: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => ({
        day: d,
        from: i === 6 ? null : "08:00",
        to: i === 6 ? null : i === 5 ? "14:00" : "19:00",
      })),
      radius_km: w.home_km + 2,
      home_area: "Sector 1, Greater Noida West",
      note: w.online
        ? "Online now and taking jobs."
        : "Offline. Back on at 8:00 AM.",
    },
    notes: w.notes,
  };
}

/* --------------------------------- customers --------------------------------- */

type CSeed = [
  string,
  string,
  string,
  string,
  number,
  number,
  string | null,
  CustomerRisk,
];
// name, phone tail, society, flat, bookings, lastBookingDaysAgo, regular help, risk
const cSeeds: CSeed[] = [
  [
    "Anita Sharma",
    "9876543210",
    "Prestige Lakeside",
    "B-1204",
    14,
    0,
    "Cook, daily 7 to 9 AM",
    "none",
  ],
  [
    "Vikram Rao",
    "9912345871",
    "Prestige Lakeside",
    "A-1102",
    6,
    20,
    "House help, 3 days a week",
    "gone_quiet",
  ],
  [
    "Neha Gupta",
    "9845012544",
    "Gaur Heights",
    "D-502",
    22,
    0,
    "House help, daily",
    "none",
  ],
  [
    "Sunita Verma",
    "9712345302",
    "Gaur Heights",
    "A-304",
    9,
    17,
    "Cook, daily",
    "gone_quiet",
  ],
  [
    "Rohit Malhotra",
    "9865432615",
    "Ajnara Greens",
    "F-1507",
    4,
    0,
    null,
    "none",
  ],
  [
    "Karan Mehta",
    "9923456128",
    "Supertech Eco Village",
    "B-901",
    2,
    0,
    null,
    "watching",
  ],
  [
    "Divya Nair",
    "9830012093",
    "Prestige Lakeside",
    "C-1001",
    17,
    0,
    "House help, 5 days a week",
    "none",
  ],
  [
    "Amit Tiwari",
    "9612345447",
    "Panchsheel Greens",
    "A-706",
    5,
    23,
    "Cook, 4 days a week",
    "gone_quiet",
  ],
  [
    "Priya Nair",
    "9811122334",
    "Gaur Heights",
    "D-210",
    11,
    1,
    "Cook, daily",
    "none",
  ],
  [
    "Vivek Jain",
    "9899001122",
    "Prestige Lakeside",
    "C-803",
    8,
    2,
    null,
    "none",
  ],
  [
    "Meera Iyer",
    "9818776655",
    "Ajnara Greens",
    "B-410",
    13,
    0,
    "House help, 6 days a week",
    "none",
  ],
  [
    "Sandeep Bhatt",
    "9910223344",
    "Mahagun Mywoods",
    "T2-1101",
    3,
    11,
    null,
    "watching",
  ],
  [
    "Pooja Arora",
    "9873300112",
    "Panchsheel Greens",
    "C-1203",
    19,
    0,
    "Cook, daily",
    "none",
  ],
  [
    "Rajesh Kulkarni",
    "9958811223",
    "Amrapali Leisure Valley",
    "E-604",
    7,
    1,
    "House help, 3 days a week",
    "none",
  ],
  ["Shweta Singh", "9717099881", "Gaur Heights", "B-1507", 10, 4, null, "none"],
  [
    "Nitin Agarwal",
    "9999123450",
    "Prestige Lakeside",
    "D-305",
    1,
    9,
    null,
    "watching",
  ],
  [
    "Kavya Menon",
    "9811200345",
    "Galaxy Vega",
    "A-902",
    16,
    0,
    "Cook, daily",
    "none",
  ],
  [
    "Arjun Kapoor",
    "9650012387",
    "Arihant Arden",
    "C-208",
    4,
    19,
    "House help, 4 days a week",
    "gone_quiet",
  ],
  [
    "Ritu Saxena",
    "9871455612",
    "Mahagun Mascot",
    "B-707",
    12,
    0,
    "Cook, 5 days a week",
    "none",
  ],
  ["Gaurav Dubey", "9910876543", "SKA Greenarch", "A-1010", 6, 3, null, "none"],
  [
    "Ishita Roy",
    "9811990077",
    "Prestige Lakeside",
    "A-1405",
    21,
    0,
    "House help, daily",
    "none",
  ],
  [
    "Manish Pandey",
    "9971234560",
    "Ajnara Greens",
    "D-1102",
    2,
    14,
    null,
    "watching",
  ],
  [
    "Smita Desai",
    "9818001234",
    "Supertech Eco Village",
    "C-503",
    9,
    2,
    "Cook, 3 days a week",
    "none",
  ],
  ["Harsh Vardhan", "9560011223", "Gaur Heights", "C-1301", 5, 0, null, "none"],
];

const cId = (i: number) => id("c0570000", i + 1);
const cNotes: Record<string, StaffNote[]> = {
  [cId(0)]: [
    {
      id: "cn-1",
      body: "Prefers calls before 10 AM. Asked about a Diwali deep-clean crew.",
      author: "Priya (ops)",
      created_at: iso(-16 * DAY),
    },
  ],
};

export function customerRow(c: CSeed, i: number): CustomerListItem {
  return {
    id: cId(i),
    full_name: c[0],
    phone: `+91${c[1]}`,
    society: c[2],
    flat: c[3],
    bookings_count: c[4],
    last_booking_at: iso(-c[5] * DAY - 2 * HOUR),
    regular_help: c[6],
    risk: c[7],
  };
}

export function customerDetail(idv: string): CustomerDetail | null {
  const i = cSeeds.findIndex((_, k) => cId(k) === idv);
  if (i < 0) return null;
  const c = cSeeds[i];
  const row = customerRow(c, i);
  const workersList = [
    "Ramesh Kumar",
    "Sunita",
    "Sunita",
    "Rekha Devi (substitute)",
    "Imran Ali",
  ];
  const cats = ["Electrician", "Cook", "Cook", "Cook", "Plumber"];
  const amounts = [249, 360, 360, 360, 149];
  const risk: CustomerDetail["risk"] =
    c[7] === "gone_quiet"
      ? {
          level: "gone_quiet",
          headline: "Gone quiet",
          detail: `No booking for ${c[5]} days after a regular pattern. The "repeat customer gone quiet" flag turns on after 14 days. Call to check in before they hire off-app.`,
        }
      : c[7] === "watching"
        ? {
            level: "watching",
            headline: "Watching",
            detail:
              "Few bookings so far. Nothing unusual yet, but worth a check-in call.",
          }
        : {
            level: "none",
            headline: "Not at risk",
            detail: `Last booking ${c[5] === 0 ? "today" : `${c[5]} days ago`}. Books regularly. The "repeat customer gone quiet" flag turns on after 14 days without a booking.`,
          };
  return {
    id: row.id,
    full_name: c[0],
    phone: row.phone,
    language: i % 3 === 0 ? "English" : "Hindi",
    customer_since: iso(-(120 + i * 9) * DAY),
    stats: {
      bookings: c[4],
      spent: c[4] * 1015,
      avg_rating_given: c[4] > 2 ? 4.9 : null,
    },
    risk,
    bookings: workersList.map((w, k) => ({
      id: `${row.id}-b${k}`,
      ref: `BK-${48217 - k * 70 - i}`,
      at: iso(-(c[5] + k) * DAY),
      category: cats[k],
      worker: w,
      amount: amounts[k],
      status: k === 0 && c[5] === 0 ? "in_progress" : "done",
    })),
    bookings_total: c[4],
    addresses: [
      {
        label: "Home",
        line: `Tower ${c[3].split("-")[0]} · Flat ${c[3].split("-")[1] ?? c[3]}, ${c[2]}, Greater Noida West`,
        note: "Gate code on file · WhatsApp updates on",
      },
      ...(i % 2 === 0
        ? [
            {
              label: "Parents' home",
              line: `Tower D · Flat 502, ${c[2]}, Greater Noida West`,
            },
          ]
        : []),
    ],
    regular_help: c[6]
      ? [
          {
            trade: c[6].split(",")[0],
            worker: "Sunita",
            schedule: c[6].split(", ").slice(1).join(", "),
            rate: "₹180/hr · ₹10,800/month",
            active: c[7] !== "gone_quiet",
            substitute: i % 2 === 0 ? "Rekha Devi · used 1 time" : undefined,
          },
        ]
      : [],
    payments: {
      autopay: c[6] ? "Active" : "Not set up",
      last_payment: `₹360 · ${new Date(NOW - c[5] * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "Asia/Kolkata" })} · UPI`,
      refunds: "None",
      tips_given: c[4] * 11,
    },
    disputes:
      i % 3 === 0
        ? [
            {
              id: `${row.id}-d1`,
              title: "Cook arrived late",
              status: "resolved",
              resolution: "Resolved with a ₹50 credit.",
            },
          ]
        : i % 7 === 3
          ? [
              {
                id: `${row.id}-d2`,
                title: "Material bill disagreement",
                status: "open",
              },
            ]
          : [],
    notes: cNotes[row.id] ?? [],
  };
}

export const CUSTOMERS: CustomerListItem[] = cSeeds.map(customerRow);
