import { Suspense } from "react";
import { FreshOnEachVisit } from "@/components/FreshOnEachVisit";
import { VerifyForm } from "./VerifyForm";

// Suspense: the form reads request-time state (RTK Query), which must not run during the
// static prerender (Next cacheComponents).
export default function VerifyPage() {
  return (
    <Suspense>
      <FreshOnEachVisit>
        <VerifyForm />
      </FreshOnEachVisit>
    </Suspense>
  );
}
