import { FieldCamps } from "@/features/people/FieldCamps";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return <FieldCamps />;
}
