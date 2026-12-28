import type { StaffRole } from "@/types";

export interface DemoUser {
  id: string;
  full_name: string;
  email: string;
  staff_role: StaffRole;
}

/** The static signed-in staff user. There is no real session yet; every screen uses this. */
export const demoUser: DemoUser = {
  id: "00000000-0000-4000-8000-0000000000aa",
  full_name: "Priya Nair",
  email: "priya.ops@hearthly.local",
  staff_role: "super_admin",
};

/** Where the console lands after sign-in. */
export const demoLanding = "/dashboard";

/**
 * The one fixed "now" every static dataset and relative label is written against, so
 * nothing drifts with the real clock: Thu 12 Nov 2026, 11:20 AM IST (milliseconds).
 */
export const DEMO_NOW = Date.parse("2026-11-12T05:50:00Z");
/** `DEMO_NOW` as an ISO string. */
export const DEMO_NOW_ISO = new Date(DEMO_NOW).toISOString();
/** Midnight of the demo day in IST. */
export const DEMO_DAY_START = Date.parse("2026-11-11T18:30:00Z");
