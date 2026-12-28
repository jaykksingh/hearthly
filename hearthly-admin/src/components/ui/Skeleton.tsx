import { cn } from "./cn";

/** Loading placeholder: indigoSoft blocks with a shimmer (off with reduce motion) (PLT-DSN-06). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("skeleton-shimmer rounded-field bg-indigo-soft", className)}
    />
  );
}

export function SkeletonRows({
  rows = 5,
  label = "Loading",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3 p-4">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
