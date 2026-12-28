"use client";

import { usePathname } from "next/navigation";
import { AccessDenied } from "@/components/AccessDenied";
import { useAdminSession } from "@/components/AdminSession";
import { PageSkeleton } from "@/components/ShellSkeleton";
import { canAccess } from "@/lib/access";

/**
 * A page renders only once GET /admin/me has answered and the staff role may use it
 * (ADM-AUTH-03). Until then a skeleton shows; for a route the role cannot use, the
 * access-denied message shows instead and the page (and its API calls) never mounts.
 */
export function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const me = useAdminSession();
  if (!me) return <PageSkeleton />;
  if (!canAccess(me.staff_role, pathname, me.access)) {
    return <AccessDenied role={me.staff_role} landing={me.landing} />;
  }
  return <>{children}</>;
}
