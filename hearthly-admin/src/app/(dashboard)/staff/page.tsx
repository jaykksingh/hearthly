import { PageHeader } from "@/components/PageHeader";
import { StaffConsole } from "@/features/staff/StaffConsole";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Staff and roles"
        subtitle="Who can sign in to Hearthly Admin and what they can do."
      />
      <StaffConsole />
    </>
  );
}
