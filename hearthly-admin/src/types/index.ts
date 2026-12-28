export type Role = "customer" | "partner" | "admin";

/** A profile as returned by hearthly-api (GET /admin/me). */
export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: Role;
  preferred_language?: "en" | "hi";
  created_at: string;
  updated_at: string;
}

/** Staff roles of the admin console. */
export type StaffRole =
  "super_admin" | "ops" | "verification" | "finance" | "support";

/** Route groups of the console; `lib/access.ts` maps each to the roles that may use it. */
export type AdminArea =
  | "dashboard"
  | "dispatch"
  | "bookings"
  | "customers"
  | "workers"
  | "verification"
  | "field-camps"
  | "disputes"
  | "rate-cards"
  | "societies"
  | "payouts"
  | "payments"
  | "reports"
  | "broadcast"
  | "staff"
  | "settings"
  | "audit-log";

/** English and Hindi text for one label. */
export interface Bilingual {
  en: string;
  hi: string;
}
