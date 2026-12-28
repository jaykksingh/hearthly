import { PageHeader } from "@/components/PageHeader";
import { OpsDashboard } from "@/features/ops-dashboard/OpsDashboard";

export default function Page() {
  return (
    <>
      <PageHeader title="Ops · Greater Noida West" />
      <OpsDashboard />
    </>
  );
}
