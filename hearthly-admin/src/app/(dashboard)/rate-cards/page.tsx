import { PageHeader } from "@/components/PageHeader";
import { RateCardEditor } from "@/features/rate-cards/RateCardEditor";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Rate cards"
        subtitle="Service pricing, festival surge and change history"
      />
      <RateCardEditor />
    </>
  );
}
