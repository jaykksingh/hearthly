import {
  DAY,
  DEMO_DAY_START,
  DEMO_NOW,
  HOUR,
  MIN,
  iso,
} from "@/features/ops/demo";
import { CATS, CAT_KEYS, CUSTOMERS, SOCIETIES } from "@/features/bookings/data";
import type {
  CategoryRow,
  CoverageSociety,
  NeedsActionItem,
  OffAppHousehold,
  OpsDashboard,
  SosAlert,
} from "./types";

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export function seedSos(): SosAlert[] {
  const t = DEMO_NOW;
  return [
    {
      id: "sos-1",
      status: "open",
      raised_at: iso(t - 3 * MIN),
      partner: {
        id: "pw-sos1",
        name: "Sunita Devi",
        trade: "House help",
        phone: "+919810045001",
      },
      booking_id: "bk-48201",
      booking_ref: "BK-48201",
      location: "Gaur City 2 · Tower D, 502",
      message: "Customer's relative is shouting at me and blocking the door.",
      acknowledged_by: null,
      acknowledged_at: null,
      resolved_note: null,
    },
    {
      id: "sos-2",
      status: "acknowledged",
      raised_at: iso(t - 19 * MIN),
      partner: {
        id: "pw-sos2",
        name: "Imran Ali",
        trade: "Plumber",
        phone: "+919810045678",
      },
      booking_id: "bk-48209",
      booking_ref: "BK-48209",
      location: "Gaur City 2 · Tower A, 1102",
      message: "Gate guard is not letting me out with my tools.",
      acknowledged_by: "Rahul Menon (ops)",
      acknowledged_at: iso(t - 16 * MIN),
      resolved_note: null,
    },
  ];
}

const NEEDS: NeedsActionItem[] = [
  {
    id: "na-1",
    severity: "urgent",
    kind: "no_show",
    title: "Cook no-show · Tower C, 803 · 7:00 AM slot",
    detail: "Offered to 5 cooks, no one has accepted · 4 min",
    booking_id: "bk-48213",
    worker_phone: null,
  },
  {
    id: "na-2",
    severity: "late",
    kind: "worker_late",
    title: "Plumber 25 min late · Tower A, 1102",
    detail: "Customer notified",
    booking_id: "bk-48209",
    worker_phone: "+919810045678",
  },
  {
    id: "na-3",
    severity: "review",
    kind: "bill_disputed",
    title: "Material bill disputed · ₹1,450 cement and sand",
    detail: "Mason crew · Tower F, 1507",
    booking_id: "bk-48198",
    worker_phone: null,
  },
  {
    id: "na-4",
    severity: "review",
    kind: "verification_queue",
    title: "9 workers waiting for verification",
    detail: "Oldest submitted Oct 26",
    booking_id: null,
    worker_phone: null,
  },
];

const COVERAGE: CoverageSociety[] = SOCIETIES.map((s, i) => ({
  society_id: s.id,
  name: s.name,
  area: s.area,
  workers_free: [31, 24, 28, 19, 22, 18][i],
  jobs_in_progress: [9, 6, 7, 5, 6, 5][i],
  unfilled: [0, 1, 2, 0, 1, 0][i],
}));

const CATEGORIES: CategoryRow[] = [
  ["house-help", 96, 93, 12, 2],
  ["cook", 74, 71, 9, 1],
  ["electrician", 38, 36, 22, 0],
  ["plumber", 27, 24, 26, 0],
  ["carpenter", 14, 12, 41, 0],
  ["painter", 9, 8, 120, 0],
  ["mason", 6, 5, 180, 0],
  ["party-helper", 4, 4, 35, 0],
].map(([slug, booked, filled, med, ns]) => ({
  slug: slug as string,
  name: CATS[slug as string].name,
  booked: booked as number,
  filled: filled as number,
  median_assign_min: med as number,
  no_shows: ns as number,
}));

function households(): OffAppHousehold[] {
  const t0 = DEMO_DAY_START;
  return Array.from({ length: 12 }, (_, i) => {
    const days = 14 + ((i * 5) % 19);
    return {
      customer_id: `cu-${i + 2}`,
      name: CUSTOMERS[(i * 2 + 1) % CUSTOMERS.length],
      society: SOCIETIES[i % SOCIETIES.length].name,
      bookings: 3 + (i % 6),
      last_booking_at: iso(t0 - days * DAY + 10 * HOUR),
      days_quiet: days,
      usual_worker: i % 4 === 3 ? null : CATS[CAT_KEYS[i % 4]].workers[i % 3],
    };
  });
}

export const getDashboard = (): OpsDashboard => dashboard();
function dashboard(): OpsDashboard {
  return {
    updated_at: iso(DEMO_NOW),
    area: "Greater Noida West",
    kpis: {
      fill_rate_pct: 94,
      fill_target_pct: 90,
      median_assign_min: 18,
      assign_target_min: 30,
      no_shows: 3,
      no_shows_covered: 2,
      no_shows_searching: 1,
      workers_online: 142,
      workers_verified: 310,
      bookings_today: 268,
      bookings_filled: 253,
    },
    sos: seedSos(),
    needs_action: NEEDS.map((n) => ({ ...n })),
    coverage: COVERAGE,
    categories: CATEGORIES,
    off_app: { count: 12, households: households() },
  };
}
