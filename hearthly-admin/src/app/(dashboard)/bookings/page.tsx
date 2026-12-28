import { PageHeader } from "@/components/PageHeader";
import { BookingsList } from "@/features/bookings/BookingsList";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Bookings"
        subtitle="All categories · Greater Noida West"
      />
      <BookingsList />
    </>
  );
}
