import { PageHeader } from "@/components/PageHeader";
import { ReportsConsole } from "@/features/reports/ReportsConsole";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Service quality, repeat use and money for Greater Noida West"
      />
      <ReportsConsole />
    </>
  );
}
