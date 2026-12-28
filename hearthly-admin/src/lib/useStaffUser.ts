"use client";

import { useAdminSession } from "@/components/AdminSession";
import { demoUser, type DemoUser } from "@/lib/demo-user";

/**
 * The signed-in staff member from GET /admin/me: id, name, email and staff role.
 * Pages render only after /admin/me has answered (RouteGuard), so inside the console this
 * is always the real person. Outside a session provider (unit tests that render a single
 * component) it falls back to the static demo user, a super admin.
 */
export function useStaffUser(): DemoUser {
  const me = useAdminSession();
  if (!me) return demoUser;
  return {
    id: me.profile.id,
    full_name: me.profile.full_name ?? me.profile.email ?? "Staff",
    email: me.profile.email ?? "",
    staff_role: me.staff_role,
  };
}
