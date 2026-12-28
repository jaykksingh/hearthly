import { PageHeader } from "@/components/PageHeader";
import { DisputesDesk } from "@/features/disputes/DisputesDesk";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Disputes"
        subtitle="Material bills, no-shows, quality and refund requests. Decide within 24 hours."
      />
      <DisputesDesk />
    </>
  );
}
