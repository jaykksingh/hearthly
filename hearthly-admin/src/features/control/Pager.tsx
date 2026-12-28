import { Button } from "@/components/ui/Button";

/** Previous / Next with a "Showing a to b of n" label, for the DataTable footer. */
export function Pager({
  page,
  pageSize,
  total,
  onPage,
  noun = "entries",
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  noun?: string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <>
      <span className="text-caption text-text-muted">
        Showing {from} to {to} of {total} {noun}
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          disabled={page >= last}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </>
  );
}
