"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ShellSkeleton } from "@/components/ShellSkeleton";
import { Banner } from "@/components/ui/Banner";
import { apiErrorMessage, useGetMeQuery } from "@/store/api";
import { useAppSelector } from "@/store";

/**
 * Role-based landing (ADM-AUTH-03): /verification, /payments or /dashboard from
 * GET /admin/me. Session problems (expired, no longer staff, two-step pending) are
 * handled by the SessionWatcher, which signs out and goes to the right page.
 */
export function Landing() {
  const router = useRouter();
  const ending = useAppSelector((s) => s.session.ended);
  const me = useGetMeQuery(undefined, { skip: !!ending });

  useEffect(() => {
    if (me.data) router.replace(me.data.landing);
  }, [me.data, router]);

  if (me.isError && !ending) {
    return (
      <main className="p-8">
        <Banner tone="danger" onRetry={() => void me.refetch()}>
          Could not load your admin session. {apiErrorMessage(me.error)}
        </Banner>
      </main>
    );
  }
  return <ShellSkeleton />;
}
