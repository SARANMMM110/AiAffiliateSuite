import { Button } from "@/components/ui/button";

export function Pagination({
  page,
  totalPages,
  total,
  onPage,
  testId,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (page: number) => void;
  testId?: string;
}) {
  if (total === 0) return null;
  return (
    <div
      className="flex items-center justify-between gap-3 text-sm text-ink-soft"
      data-testid={testId ?? "pagination"}
    >
      <span>
        Page {page} of {totalPages} · {total} total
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
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
