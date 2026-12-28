import { PageHeader } from "@/components/PageHeader";
import { DispatchDesk } from "@/features/dispatch/DispatchDesk";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Dispatch desk"
        subtitle="Bookings at risk of missing a worker, with ranked candidates to act on"
      />
      <DispatchDesk />
    </>
  );
}
