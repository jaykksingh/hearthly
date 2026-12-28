import { accessMatrix, staffRoleLabel } from "@/lib/access";
import type { StaffRole } from "@/types";
import type { StaffMember } from "./types";

export const ROLES: StaffRole[] = [
  "super_admin",
  "ops",
  "verification",
  "finance",
  "support",
];

export const roleOptions = ROLES.map((r) => ({
  value: r,
  label: r === "super_admin" ? "Admin (super admin)" : staffRoleLabel[r],
}));

export function validateEmail(
  email: string,
  existing: string[],
): string | null {
  const e = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
    return "Enter a valid email address.";
  if (existing.map((x) => x.toLowerCase()).includes(e))
    return "This email already has an account or a pending invite.";
  return null;
}

/** Matrix rows come from the access matrix (API_CONTRACT_M1) so the screen cannot drift from the route guards. */
export const AREA_LABEL: Record<string, string> = {
  dashboard: "Ops dashboard",
  dispatch: "Dispatch",
  bookings: "Bookings",
  customers: "Customers",
  workers: "Workers",
  verification: "Verification",
  "field-camps": "Field camps",
  disputes: "Disputes",
  "rate-cards": "Rate cards and commission",
  societies: "Societies and RWAs",
  payouts: "UPI payouts",
  payments: "Payments and refunds",
  reports: "Reports",
  broadcast: "Broadcast",
  staff: "Staff and roles",
  settings: "Settings",
  "audit-log": "Audit log",
};

export const matrixRows = () =>
  Object.entries(accessMatrix).map(([area, roles]) => ({
    area,
    label: AREA_LABEL[area] ?? area,
    roles,
  }));

/** Staff who have not set up two-step; flagged with the required-by date. */
export const missingTwoStep = (staff: StaffMember[]) =>
  staff.filter((s) => !s.mfa_enrolled);

/** True when the date (YYYY-MM-DD) is today or later in IST. */
export function validRequiredBy(date: string, now = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const today = new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return date >= today;
}
