import { PageHeader } from "@/components/PageHeader";
import { SettingsForm } from "@/features/settings/SettingsForm";

// Renders after GET /admin/me confirms the role (RouteGuard), so it cannot be instant.
export const instant = false;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Rules that apply to all of Greater Noida West"
      />
      <SettingsForm />
    </>
  );
}
