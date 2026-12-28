import { DEMO_NOW } from "@/lib/demo-user";
import type { DisputeDetail } from "./types";

const H = 3_600_000;
const iso = (offsetMs: number) => new Date(DEMO_NOW + offsetMs).toISOString();

/** Sample disputes. Open items are due 24 h after opening; times are relative to page load. */
export const openDisputes = (): DisputeDetail[] => {
  const base = {
    status: "open" as const,
  };
  const mk = (
    o: Partial<DisputeDetail> & {
      left_ms: number;
      id: string;
      kind: DisputeDetail["kind"];
      title: string;
      summary: string;
      booking_ref: string;
      service: string;
      place: string;
      worker: string;
      amount_paise: number;
    },
  ): DisputeDetail => {
    const { left_ms, ...rest } = o;
    return {
      ...base,
      booking_id: `bk-${rest.booking_ref}`,
      customer: "Rohit Malhotra",
      chat: [],
      opened_at: iso(left_ms - 24 * H),
      due_at: iso(left_ms),
      ...rest,
    } as DisputeDetail;
  };
  return [
    mk({
      id: "dsp-1",
      kind: "material_bill",
      title: "Material bill disputed",
      summary: "₹1,450 cement and sand · Tower F, 1507",
      left_ms: 3 * H + 20 * 60_000,
      booking_ref: "BK-48198",
      service: "Mason crew",
      place: "Tower F, 1507",
      worker: "Suresh Yadav",
      amount_paise: 145000,
      bill: {
        caption: "Gupta Building Material · Oct 29, 8:50 AM",
        lines: [
          {
            item: "Cement, 4 bags",
            on_bill_paise: 180000,
            market_paise: 152000,
          },
          {
            item: "Sand, 1 trolley",
            on_bill_paise: 145000,
            market_paise: 140000,
          },
        ],
        disputed_on_bill_paise: 145000,
        disputed_market_paise: 118000,
      },
      chat: [
        {
          who: "Rohit Malhotra",
          at: "9:05 AM",
          text: "The cement rate looks high. The bag at Gupta shop on the main road is cheaper.",
        },
        {
          who: "Suresh Yadav",
          at: "9:08 AM",
          text: "Sahab, nearby shop was out of stock. I bought where I could get it quickly so work would not stop.",
        },
        {
          who: "Rohit Malhotra",
          at: "9:10 AM",
          text: "I will not approve this amount.",
        },
      ],
    }),
    mk({
      id: "dsp-2",
      kind: "no_show",
      title: "Worker did not arrive",
      summary: "Refund requested ₹149 · Tower A, 1102",
      left_ms: 9 * H,
      booking_ref: "BK-48170",
      service: "Electrician visit",
      place: "Tower A, 1102",
      customer: "Anita Sharma",
      worker: "Imran Khan",
      amount_paise: 14900,
      chat: [
        {
          who: "Anita Sharma",
          at: "11:40 AM",
          text: "Nobody came for the 11 AM slot and the phone was off.",
        },
      ],
    }),
    mk({
      id: "dsp-3",
      kind: "rework",
      title: "Repair came back (rework)",
      summary: "Switch change, day 3 of 7 · Tower D, 502",
      left_ms: 14 * H,
      booking_ref: "BK-47981",
      service: "Switch or socket replacement",
      place: "Tower D, 502",
      customer: "Vikram Singh",
      worker: "Sunil Sharma",
      amount_paise: 14900,
      chat: [
        {
          who: "Vikram Singh",
          at: "7:15 PM",
          text: "The switch sparks again. It is inside the 7 day guarantee.",
        },
      ],
    }),
    mk({
      id: "dsp-4",
      kind: "tip",
      title: "Tip not received",
      summary: "Worker says ₹50 tip missing · Tower A, 304",
      left_ms: 20 * H,
      booking_ref: "BK-48044",
      service: "Cook, morning",
      place: "Tower A, 304",
      customer: "Neha Gupta",
      worker: "Pooja Kumari",
      amount_paise: 5000,
      chat: [
        {
          who: "Pooja Kumari",
          at: "8:30 AM",
          text: "Madam said she added a tip but I only got the base amount.",
        },
      ],
    }),
    mk({
      id: "dsp-5",
      kind: "early_leave",
      title: "Cook left early",
      summary: "Left 40 min early · Tower C, 1001",
      left_ms: 22 * H,
      booking_ref: "BK-48090",
      service: "Cook, evening",
      place: "Tower C, 1001",
      customer: "Meera Joshi",
      worker: "Babli Devi",
      amount_paise: 9900,
      chat: [
        {
          who: "Meera Joshi",
          at: "7:50 PM",
          text: "She left at 7:20 and the dal was not done.",
        },
      ],
    }),
    mk({
      id: "dsp-6",
      kind: "no_show",
      title: "Painter late by 3 hours",
      summary: "Refund requested ₹499 · Tower B, 704",
      left_ms: -2 * H,
      booking_ref: "BK-48002",
      service: "Wall touch-up",
      place: "Tower B, 704",
      customer: "Sanjay Mehta",
      worker: "Dinesh Kumar",
      amount_paise: 49900,
      chat: [
        {
          who: "Sanjay Mehta",
          at: "10:10 AM",
          text: "He came at 1 PM instead of 10 AM.",
        },
      ],
    }),
  ];
};

export const resolvedDisputes = (): DisputeDetail[] =>
  Array.from({ length: 41 }, (_, i) => {
    const n = i + 1;
    const kinds = [
      "no_show",
      "rework",
      "tip",
      "early_leave",
      "material_bill",
    ] as const;
    const kind = kinds[i % 5];
    return {
      id: `dsp-r${n}`,
      kind,
      title: [
        "Worker did not arrive",
        "Repair came back (rework)",
        "Tip not received",
        "Cook left early",
        "Material bill disputed",
      ][i % 5],
      summary: `BK-47${900 - n} · Tower ${"ABCDEF"[i % 6]}, ${100 + n * 7}`,
      status: "resolved",
      opened_at: iso(-(n + 1) * 7 * H),
      due_at: iso(-(n + 1) * 7 * H + 24 * H),
      resolution: {
        action: (
          [
            "refund",
            "rework",
            "close",
            "warn_worker",
            "approve_partial",
          ] as const
        )[i % 5],
        note: "Checked chat and booking trail, resolved with both sides.",
        amount_paise: i % 5 === 0 ? 14900 : undefined,
        by: "Priya Nair",
        at: iso(-n * 7 * H),
      },
      booking_id: `bk-${n}`,
      booking_ref: `BK-47${900 - n}`,
      service: "Home service",
      place: `Tower ${"ABCDEF"[i % 6]}`,
      customer: "Customer",
      worker: "Worker",
      amount_paise: 14900,
      chat: [],
    } as DisputeDetail;
  });
