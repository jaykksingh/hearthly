import { PageHeader } from "@/components/PageHeader";
import { AuditLogViewer } from "@/features/audit-log/AuditLogViewer";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Audit log"
        subtitle="Every staff action that changes money, rules or access. Entries cannot be edited."
      />
      <AuditLogViewer />
    </>
  );
}
