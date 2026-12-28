"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "@/store";
import { BFF, hearthlyApi } from "@/store/api";
import { sessionHandled, signInUrlFor } from "@/store/sessionSlice";

/**
 * Acts once when the API says the session can no longer be used (see sessionSlice):
 * signs the browser out (which clears the session cookies the proxy reads) and goes to
 * the sign-in page with the reason. Clearing the cookies is what stops the proxy from
 * sending the person straight back into the console.
 *
 * The "ended" state stays set until the sign-in page is reached: while it is set the
 * shell skips its queries, so nothing refetches and fails again on the way out. Cached
 * data is dropped on arrival.
 */
export function SessionWatcher() {
  const ended = useAppSelector((s) => s.session.ended);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const started = useRef(false);
  const reason = ended?.reason;
  const target = reason === "mfa" ? "/login/verify" : "/login";

  // Leave: sign out (except for a pending two-step code), then navigate. Once.
  useEffect(() => {
    if (!ended || started.current) return;
    started.current = true;
    void (async () => {
      if (ended.reason !== "mfa") {
        // Direct call (not an RTK endpoint) so it can never feed back into this.
        await fetch(`${BFF}/admin/auth/sign-out`, { method: "POST" }).catch(
          () => {},
        );
      }
      // The sign-in page explains why (12-hour limit, reset by a super admin, ...).
      router.replace(signInUrlFor(ended));
    })();
  }, [ended, router]);

  // Arrived: drop everything cached for the old session and get ready for the next.
  useEffect(() => {
    if (!reason || !started.current || pathname !== target) return;
    dispatch(hearthlyApi.util.resetApiState());
    dispatch(sessionHandled());
    started.current = false;
  }, [reason, pathname, target, dispatch]);

  return null;
}
