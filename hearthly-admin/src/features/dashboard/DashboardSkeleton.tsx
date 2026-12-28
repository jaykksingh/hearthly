import { KpiRow } from "@/components/ui/KpiTile";
import { Skeleton } from "@/components/ui/Skeleton";

/** Same shape as the Ops dashboard: KPI row, two chart panels, a table. */
export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard"
      className="flex flex-col gap-5"
    >
      <KpiRow>
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-2 rounded-panel border border-line bg-surface px-4 py-3.5"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        ))}
      </KpiRow>
      <div className="flex flex-wrap gap-4">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex min-w-0 flex-[1_1_26rem] flex-col gap-3 rounded-panel border border-line bg-surface p-4"
          >
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-40 w-full" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-4">
        <Skeleton className="h-5 w-36" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
