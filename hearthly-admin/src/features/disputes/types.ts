/** Proposed API shapes for this area (UI runs on static data in data.ts). */
export type DisputeKind =
  "material_bill" | "no_show" | "rework" | "tip" | "early_leave";
export type DisputeStatus = "open" | "resolved";
export type DisputeAction =
  | "approve_bill"
  | "approve_partial"
  | "refund"
  | "rework"
  | "warn_worker"
  | "close";

export interface DisputeResolution {
  action: DisputeAction;
  note: string;
  amount_paise?: number;
  by: string;
  at: string;
}

export interface DisputeListItem {
  id: string;
  kind: DisputeKind;
  title: string;
  summary: string;
  status: DisputeStatus;
  opened_at: string;
  /** SLA deadline: 24 hours after opening. */
  due_at: string;
  resolution?: DisputeResolution;
}

export interface BillLine {
  item: string;
  on_bill_paise: number;
  market_paise: number;
}

export interface DisputeDetail extends DisputeListItem {
  booking_id: string;
  booking_ref: string;
  service: string;
  place: string;
  customer: string;
  worker: string;
  /** Amount in dispute, paise. */
  amount_paise: number;
  bill?: {
    caption: string;
    lines: BillLine[];
    disputed_on_bill_paise: number;
    disputed_market_paise: number;
  };
  chat: { who: string; at: string; text: string }[];
}

export interface DisputeResolveInput {
  action: DisputeAction;
  note: string;
  amount_paise?: number;
}
