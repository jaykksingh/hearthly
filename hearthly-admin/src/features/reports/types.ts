/** Proposed API shapes for this area (UI runs on static data in data.ts). */
export interface ReportsQuery {
  /** YYYY-MM-DD, IST. */
  from: string;
  to: string;
}

export interface ReportKpis {
  fill_rate_pct: number;
  median_assign_minutes: number;
  repeat_rate_pct: number;
  no_show_rate_pct: number;
  bookings: number;
  gmv_paise: number;
  commission_paise: number;
  payouts_paise: number;
}

export interface ReportWeek {
  /** Monday, YYYY-MM-DD. */
  week_start: string;
  bookings: number;
  fill_rate_pct: number;
  gmv_paise: number;
  commission_paise: number;
  payouts_paise: number;
}

export interface ReportCategory {
  category: string;
  label: string;
  bookings: number;
  fill_rate_pct: number;
  /** "12 min" or "1 day (quote)". */
  median_assign: string;
  repeat_rate_pct: number;
  no_show_pct: number;
  gmv_paise: number;
  commission_paise: number;
}

export interface QuietCustomer {
  customer_id: string;
  name: string;
  category: string;
  last_booked_at: string;
  bookings: number;
  risk: "high" | "watch" | "low";
}

export interface ReportSummary {
  range: ReportsQuery;
  kpis: ReportKpis;
  weekly: ReportWeek[];
  categories: ReportCategory[];
  quiet_customers: QuietCustomer[];
}
