import type { StaffRole } from '../../data/types.js';

/**
 * Staff role access matrix (API_CONTRACT_M1.md "Staff role access matrix", PRD 10.4).
 * The API enforces it per /admin route group; GET /admin/me returns the caller's list so
 * the admin app can build its navigation from the same table.
 */
export const ADMIN_AREAS = [
  'dashboard',
  'dispatch',
  'bookings',
  'customers',
  'workers',
  'verification',
  'field-camps',
  'disputes',
  'rate-cards',
  'societies',
  'payouts',
  'payments',
  'reports',
  'broadcast',
  'staff',
  'settings',
  'audit-log',
] as const;

export type AdminArea = (typeof ADMIN_AREAS)[number];

const ALL: StaffRole[] = ['super_admin', 'ops', 'verification', 'finance', 'support'];

export const ACCESS_MATRIX: Record<AdminArea, readonly StaffRole[]> = {
  dashboard: ALL,
  dispatch: ['super_admin', 'ops', 'support'],
  bookings: ['super_admin', 'ops', 'support'],
  customers: ['super_admin', 'ops', 'support'],
  workers: ['super_admin', 'ops', 'verification', 'support'],
  verification: ['super_admin', 'verification'],
  'field-camps': ['super_admin', 'ops'],
  disputes: ['super_admin', 'ops', 'finance', 'support'],
  'rate-cards': ['super_admin', 'finance'],
  societies: ['super_admin', 'ops'],
  payouts: ['super_admin', 'finance'],
  payments: ['super_admin', 'finance'],
  reports: ['super_admin', 'ops', 'finance'],
  broadcast: ['super_admin', 'ops'],
  staff: ['super_admin'],
  settings: ['super_admin'],
  'audit-log': ['super_admin'],
};

export function canUse(role: StaffRole, area: AdminArea): boolean {
  return ACCESS_MATRIX[area].includes(role);
}

export function accessFor(role: StaffRole): AdminArea[] {
  return ADMIN_AREAS.filter((area) => canUse(role, area));
}

/** Role-based landing (ADM-AUTH-03). */
export function landingFor(role: StaffRole): string {
  if (role === 'verification') return '/verification';
  if (role === 'finance') return '/payments';
  return '/dashboard';
}
