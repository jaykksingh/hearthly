import { PageHeader } from "@/components/PageHeader";
import { BroadcastConsole } from "@/features/broadcast/BroadcastConsole";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Broadcast"
        subtitle="Send a message to workers or customers"
      />
      <BroadcastConsole />
    </>
  );
}
