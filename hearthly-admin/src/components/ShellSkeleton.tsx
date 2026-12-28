import { Skeleton } from "@/components/ui/Skeleton";
import { DashboardSkeleton } from "@/features/dashboard/DashboardSkeleton";

export const shellFrame = "flex min-h-screen flex-wrap items-stretch";
export const shellMain =
  "flex min-w-0 flex-[999_1_35rem] flex-col px-8 pt-6 pb-10";

/** The ink sidebar's shape while GET /admin/me loads (17 fixed items). */
export function SidebarSkeleton() {
  return (
    <div
      aria-hidden
      className="flex w-full flex-col gap-4 bg-ink px-3.5 py-5 stack:max-w-60 stack:basis-55 stack:grow"
    >
      <span className="px-3 pb-1 font-display text-screen-title font-extrabold text-on-dark-marigold">
        Hearthly
      </span>
      <div className="grid grid-cols-2 gap-1 stack:flex stack:flex-col">
        {Array.from({ length: 17 }, (_, i) => (
          <div key={i} className="flex min-h-10 items-center px-3">
            <div className="h-3.5 w-3/4 rounded-field bg-dark-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A page's shape: title, subtitle and the dashboard blocks. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading the console">
      <div className="mb-5 flex flex-col gap-2">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-56" />
      </div>
      <DashboardSkeleton />
    </div>
  );
}

/** Whole-console skeleton (landing page, layout fallback). */
export function ShellSkeleton() {
  return (
    <div className={shellFrame}>
      <SidebarSkeleton />
      <main className={shellMain}>
        <PageSkeleton />
      </main>
    </div>
  );
}
