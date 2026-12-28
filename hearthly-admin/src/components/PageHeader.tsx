/** Title pageTitle (Baloo 2 700 30/36), subtitle textMuted 16; right side holds actions or a pill. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <h1 className="font-display text-page-title font-bold">{title}</h1>
        {subtitle && <p className="text-body text-text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
