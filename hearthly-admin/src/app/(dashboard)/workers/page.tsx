import { WorkersList } from "@/features/people/WorkersList";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return <WorkersList />;
}
