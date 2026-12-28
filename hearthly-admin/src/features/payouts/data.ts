import { DEMO_DAY_START, HOUR, iso } from "@/features/ops/demo";
import type {
  PayoutBatch,
  PayoutFailure,
  PayoutRow,
  PayoutStatus,
} from "./types";

export const dueAt = (batch: string) => {
  const m = /^(\d+):00 (AM|PM)$/.exec(batch);
  if (!m) return null;
  const h = (Number(m[1]) % 12) + (m[2] === "PM" ? 12 : 0);
  return iso(DEMO_DAY_START + h * HOUR);
};

export function seedPayouts(): PayoutRow[] {
  const out: PayoutRow[] = [];
  const mk = (
    n: number,
    worker: string,
    upi: string,
    jobs: number,
    rupees: number,
    status: PayoutStatus,
    failure: PayoutFailure | null,
    batch: string,
  ) =>
    out.push({
      id: `po-${n}`,
      worker: { id: `pw-${n}`, name: worker },
      upi_masked: upi,
      jobs,
      amount_paise: rupees * 100,
      utr:
        status === "sent"
          ? `6304${String(18227145 + n * 157).padStart(8, "0")}`
          : null,
      status,
      batch,
      due_at: status === "pending" ? dueAt(batch) : null,
      failure,
    });
  mk(1, "Ramesh Kumar", "ra•••@okbank", 3, 1047, "sent", null, "10:00 AM");
  mk(2, "Sunita Devi", "su•••@ybl", 2, 360, "sent", null, "10:00 AM");
  mk(3, "Rekha Devi", "re•••@paytm", 1, 540, "sent", null, "10:00 AM");
  mk(4, "Imran Ali", "im•••@okicici", 2, 1398, "pending", null, "6:00 PM");
  mk(
    5,
    "Suresh Yadav",
    "ra•••@okbank",
    1,
    900,
    "failed",
    "upi_inactive",
    "2:00 PM",
  );
  mk(
    6,
    "Pooja Devi",
    "po•••@paytm",
    2,
    720,
    "failed",
    "name_mismatch",
    "2:00 PM",
  );
  mk(
    7,
    "Mohd. Arif",
    "mo•••@okaxis",
    1,
    1100,
    "failed",
    "bank_limit",
    "2:00 PM",
  );
  mk(8, "Dinesh Kumar", "di•••@ybl", 1, 830, "failed", "bank_limit", "2:00 PM");
  mk(
    9,
    "Babli Devi",
    "ba•••@paytm",
    1,
    600,
    "failed",
    "upi_inactive",
    "2:00 PM",
  );
  const names = [
    "Kamla Devi",
    "Deepak Chauhan",
    "Vinod Pal",
    "Meena Rawat",
    "Lakshmi Bai",
    "Satish Tyagi",
    "Nitin Rawat",
    "Hari Om",
    "Geeta Kumari",
    "Anil Verma",
  ];
  const banks = ["okbank", "ybl", "paytm", "okicici"];
  const amounts = [180, 360, 540, 720, 249, 1250];
  for (let k = 0; k < 31; k++) {
    const nm = names[k % names.length];
    const status: PayoutStatus = k < 24 ? "sent" : "pending";
    mk(
      10 + k,
      nm,
      `${nm.slice(0, 2).toLowerCase()}•••@${banks[k % 4]}`,
      1 + (k % 3),
      amounts[k % 6],
      status,
      null,
      status === "sent" ? (k % 2 ? "2:00 PM" : "10:00 AM") : "6:00 PM",
    );
  }
  return out;
}

/** Day headline numbers; the failed and pending tiles are derived from the live list. */
export const PAYOUT_BASE = {
  sent_paise: 18460000,
  sent_count: 211,
  pending_paise: 3820000,
  pending_count: 44,
  tips_paise: 640000,
};

export function seedBatches(): PayoutBatch[] {
  return [
    {
      id: "pb-1",
      scheduled_at: iso(DEMO_DAY_START + 10 * HOUR),
      label: "Morning jobs",
      payouts: 96,
      amount_paise: 7230000,
      status: "sent",
      failed: 0,
    },
    {
      id: "pb-2",
      scheduled_at: iso(DEMO_DAY_START + 14 * HOUR),
      label: "",
      payouts: 115,
      amount_paise: 11230000,
      status: "failed_some",
      failed: 5,
    },
    {
      id: "pb-3",
      scheduled_at: iso(DEMO_DAY_START + 18 * HOUR),
      label: "Jobs finished after 2:00 PM",
      payouts: 44,
      amount_paise: 3820000,
      status: "scheduled",
      failed: 0,
    },
    {
      id: "pb-4",
      scheduled_at: iso(DEMO_DAY_START + 21 * HOUR),
      label: "Evening jobs and retries",
      payouts: 0,
      amount_paise: null,
      status: "scheduled",
      failed: 0,
    },
  ];
}
