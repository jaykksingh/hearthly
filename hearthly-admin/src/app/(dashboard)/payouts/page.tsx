import { PageHeader } from "@/components/PageHeader";
import { PayoutsDesk } from "@/features/payouts/PayoutsDesk";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="UPI payouts"
        subtitle="Workers are paid the same day, straight to their own UPI ID"
      />
      <PayoutsDesk />
    </>
  );
}
