import { PageHeader } from "@/components/PageHeader";
import { VerificationConsole } from "@/features/verification/VerificationConsole";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Worker verification"
        subtitle="Workers enter homes only after ID, police verification and photo match all pass."
      />
      <VerificationConsole />
    </>
  );
}
