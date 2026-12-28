import { cn } from "./cn";

/** White, 1px border, radius 12; header 17/700 with padding 14 16 and a bottom border. */
export function Panel({
  title,
  actions,
  children,
  className,
  bodyClassName,
  ...rest
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-panel border border-line bg-surface",
        className,
      )}
      {...rest}
    >
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5">
          <h2 className="text-body-l font-bold">{title}</h2>
          {actions}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
