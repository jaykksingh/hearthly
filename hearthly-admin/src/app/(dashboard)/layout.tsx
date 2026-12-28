import { Suspense } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ShellSkeleton } from "@/components/ShellSkeleton";

/**
 * Pages here render only after GET /admin/me has confirmed the staff role may use them
 * (see RouteGuard), so they cannot be part of the static shell. Per the Next docs for
 * session-dependent segments, opt out of instant-navigation validation; navigations between
 * the pages below are still validated.
 */
export const instant = false;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The sidebar reads the pathname and the dynamic [id] routes read params, so the
  // frame streams in behind a skeleton.
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
