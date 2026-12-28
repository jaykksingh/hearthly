import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { PaymentsDesk } from "@/features/payments/PaymentsDesk";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Payments and refunds"
        subtitle="Customers pay by UPI after the job. UPI AutoPay for recurring help."
      />
      <Suspense>
        <PaymentsDesk />
      </Suspense>
    </>
  );
}
