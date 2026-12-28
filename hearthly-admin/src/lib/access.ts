import type { AdminArea, StaffRole } from "@/types";
import { navItems } from "./nav";

/**
 * Staff role access matrix ("Staff role access matrix" in the API contract).
 * Pure helpers: pass a role (the static demo user for now), get the allowed areas.
 */
export const accessMatrix: Record<AdminArea, StaffRole[]> = {
  dashboard: ["super_admin", "ops", "verification", "finance", "support"],
  dispatch: ["super_admin", "ops", "support"],
  bookings: ["super_admin", "ops", "support"],
  customers: ["super_admin", "ops", "support"],
  workers: ["super_admin", "ops", "verification", "support"],
  verification: ["super_admin", "verification"],
  "field-camps": ["super_admin", "ops"],
  disputes: ["super_admin", "ops", "finance", "support"],
  "rate-cards": ["super_admin", "finance"],
  societies: ["super_admin", "ops"],
  payouts: ["super_admin", "finance"],
  payments: ["super_admin", "finance"],
  reports: ["super_admin", "ops", "finance"],
  broadcast: ["super_admin", "ops"],
  staff: ["super_admin"],
  settings: ["super_admin"],
  "audit-log": ["super_admin"],
};

export function areaOf(pathname: string): string {
  return pathname.split("/")[1] ?? "";
}

export function accessFor(role: StaffRole): AdminArea[] {
  return (Object.keys(accessMatrix) as AdminArea[]).filter((a) =>
    accessMatrix[a].includes(role),
  );
}

export function canAccess(
  role: StaffRole,
  pathname: string,
  access?: AdminArea[],
): boolean {
  const area = areaOf(pathname);
  if (!(area in accessMatrix)) return true; // unknown routes 404
  const allowed = access ?? accessFor(role);
  return allowed.includes(area as AdminArea);
}

export function lockedRoutes(role: StaffRole, access?: AdminArea[]): string[] {
  return navItems.map((i) => i.href).filter((h) => !canAccess(role, h, access));
}

export const staffRoleLabel: Record<StaffRole, string> = {
  super_admin: "Super admin",
  ops: "Ops",
  verification: "Verification",
  finance: "Finance",
  support: "Support",
};

/**
 * Role capabilities behind the role-aware buttons. Components pass the demo user's
 * role (src/lib/demo-user.ts); nothing else decides who may write.
 */
export type Capability =
  | "operate" // cancel, reassign, SOS and dispatch-style actions
  | "money" // payments, refunds and payouts
  | "writeWorkers" // suspend and change tiers
  | "writePlaces" // camps and societies
  | "addNotes" // booking notes
  | "broadcast"
  | "admin"; // staff, settings and audit log

export const capabilityRoles: Record<Capability, StaffRole[]> = {
  operate: ["super_admin", "ops"],
  money: ["super_admin", "finance"],
  writeWorkers: ["super_admin", "ops", "verification"],
  writePlaces: ["super_admin", "ops"],
  addNotes: ["super_admin", "ops", "support"],
  broadcast: ["super_admin", "ops"],
  admin: ["super_admin"],
};

export const can = (role: StaffRole, capability: Capability): boolean =>
  capabilityRoles[capability].includes(role);

export const canOperate = (role: StaffRole) => can(role, "operate");
export const canDoMoney = (role: StaffRole) => can(role, "money");
