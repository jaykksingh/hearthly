"use client";

import { Suspense, useEffect } from "react";
import { AdminSessionProvider } from "@/components/AdminSession";
import { RouteGuard } from "@/components/RouteGuard";
import {
  PageSkeleton,
  SidebarSkeleton,
  shellFrame,
  shellMain,
} from "@/components/ShellSkeleton";
import { Sidebar } from "@/components/Sidebar";
import { useSessionEvents } from "@/components/useSessionEvents";
import { SignOutButton } from "@/components/SignOutButton";
import { Banner } from "@/components/ui/Banner";
import { canAccess, lockedRoutes, staffRoleLabel } from "@/lib/access";
import { openDisputes } from "@/features/disputes/data";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  apiErrorMessage,
  useGetMeQuery,
  useListVerificationQuery,
} from "@/store/api";
import { sessionEnded } from "@/store/sessionSlice";

/** setTimeout cannot wait longer than this (about 24.8 days). */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/**
 * Sidebar count badges. Verification is the API's total (none until it is known). Disputes
 * are still on static data (their API routes come in a later task).
 */
export function navCounts(verification?: number): Record<string, number> {
  return {
    ...(verification === undefined ? {} : { "/verification": verification }),
    "/disputes": openDisputes().length,
  };
}

/**
 * Dashboard frame (ADM-AUTH-03, -06). GET /admin/me (RTK Query, shared cache) gives the
 * role, landing, access list and when the session ends. The page renders only after it
 * has answered and only when the role may use the route (RouteGuard). When the API
 * refuses the session (401, or 403 because the staff role was removed) or the session
 * reaches its time limit, the SessionWatcher signs the browser out; until it has
 * navigated away the shell skips its queries and shows a skeleton.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const ending = useAppSelector((s) => s.session.ended);
  const dispatch = useAppDispatch();
  // Loaded once per session; no polling. Skipped while the session is ending, so nothing
  // refetches on the way out.
  const me = useGetMeQuery(undefined, { skip: !!ending });
  // Signed out on another device, two-step reset, staff role removed: the API pushes it on
  // the session event stream and the SessionWatcher signs this browser out at once, even on
  // a page that makes no API calls (the dashboard).
  useSessionEvents(!!me.data && !ending);
  // The time limit is known in advance: sign out when it is reached, without asking the
  // API, and say why ("signed out after 12 hours").
  const sessionWindow = ending ? undefined : me.data?.session;
  useEffect(() => {
    if (!sessionWindow) return;
    const end = Date.parse(sessionWindow.ends_at);
    if (Number.isNaN(end)) return;
    const id = setTimeout(
      () =>
        dispatch(
          sessionEnded({
            reason: "session_limit",
            hours: sessionWindow.max_hours,
          }),
        ),
      Math.min(Math.max(0, end - Date.now()), MAX_TIMEOUT_MS),
    );
    return () => clearTimeout(id);
  }, [sessionWindow, dispatch]);
  const data = ending ? undefined : me.data;
  // Every decision in the queue refreshes this total too (same cache tag).
  const queue = useListVerificationQuery(
    { page: 1, page_size: 1 },
    {
      skip: !data || !canAccess(data.staff_role, "/verification", data.access),
    },
  );
  // Badges only for areas the role can open.
  const counts = Object.fromEntries(
    Object.entries(navCounts(queue.data?.total)).filter(
      ([href]) => data && canAccess(data.staff_role, href, data.access),
    ),
  );
  const name = data
    ? (data.profile.full_name ?? data.profile.email ?? "Staff")
    : "";

  let content: React.ReactNode;
  if (ending) {
    content = <PageSkeleton />;
  } else if (me.isError && !data) {
    content = (
      <Banner tone="danger" onRetry={() => void me.refetch()}>
        Could not load your admin session. {apiErrorMessage(me.error)}
      </Banner>
    );
  } else {
    content = (
      <Suspense>
        <RouteGuard>{children}</RouteGuard>
      </Suspense>
    );
  }

  return (
    <AdminSessionProvider me={data ?? null}>
      <div className={shellFrame}>
        {data ? (
          <Sidebar
            counts={counts}
            lockedHrefs={lockedRoutes(data.staff_role, data.access)}
            footer={
              <div className="flex flex-col gap-2 px-3 text-caption text-on-dark-muted">
                <div>
                  <div className="font-semibold text-white">{name}</div>
                  <div>{staffRoleLabel[data.staff_role]}</div>
                </div>
                <SignOutButton />
              </div>
            }
          />
        ) : (
          <SidebarSkeleton />
        )}
        <main className={shellMain}>{content}</main>
      </div>
    </AdminSessionProvider>
  );
}
