import { Suspense } from "react";
import { FreshOnEachVisit } from "@/components/FreshOnEachVisit";
import { InviteForm } from "./InviteForm";

/**
 * /invite#token=...: the link in a staff invite email (ADM-STF-02). Public (the person has
 * no account yet); the token is in the URL fragment, so it never reaches a server log.
 *
 * Suspense: the form reads request-time state (RTK Query, the URL fragment), which must not
 * run during the static prerender (Next cacheComponents). FreshOnEachVisit: it starts clean
 * on every visit, like the sign-in steps.
 */
export default function InvitePage() {
  return (
    <Suspense>
      <FreshOnEachVisit>
        <InviteForm />
      </FreshOnEachVisit>
    </Suspense>
  );
}
