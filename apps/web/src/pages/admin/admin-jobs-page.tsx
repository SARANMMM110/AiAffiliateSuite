import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { listAdminJobs } from "@/services/admin";
import { ApiClientError } from "@/services/api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AdminPageHeader, AdminPanel } from "./admin-ui";

const STATUSES = ["", "QUEUED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"];

export function AdminJobsPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page") || 1) || 1);
  const status = params.get("status") ?? "";

  const query = useQuery({
    queryKey: ["admin", "jobs", page, status],
    queryFn: ({ signal }) =>
      listAdminJobs({
        page,
        pageSize: 20,
        status: status || undefined,
        signal,
      }),
  });

  const error =
    query.error instanceof ApiClientError
      ? query.error.message
      : query.isError
        ? "Failed to load jobs"
        : null;

  function setStatus(next: string) {
    const sp = new URLSearchParams(params);
    if (next) sp.set("status", next);
    else sp.delete("status");
    sp.set("page", "1");
    setParams(sp);
  }

  function goPage(nextPage: number) {
    const sp = new URLSearchParams(params);
    sp.set("page", String(nextPage));
    setParams(sp);
  }

  return (
    <div className="grid gap-7" data-testid="admin-jobs">
      <AdminPageHeader
        eyebrow="Infrastructure"
        title="Background jobs"
        description="Read-only monitoring of queues and workers. Cancellation and retries stay server-side."
        actions={
          <Button
            variant="secondary"
            className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Refresh
          </Button>
        }
      />

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Job status filter"
      >
        {STATUSES.map((s) => {
          const active = status === s;
          return (
            <button
              key={s || "all"}
              type="button"
              onClick={() => setStatus(s)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] transition",
                active
                  ? "border-accent/40 bg-accent-soft text-accent-strong"
                  : "border-line bg-mist text-ink-muted hover:border-line-strong hover:text-ink",
              )}
            >
              {s || "All"}
            </button>
          );
        })}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminPanel padding={false}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-ink-muted">
              <tr>
                <th className="px-5 py-3.5 font-medium">Type</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Attempts</th>
                <th className="px-5 py-3.5 font-medium">Created</th>
                <th className="px-5 py-3.5 font-medium">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {query.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-ink-muted">
                    Loading jobs…
                  </td>
                </tr>
              ) : null}
              {!query.isLoading && (query.data?.items.length ?? 0) === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-6 text-ink-muted"
                    data-testid="admin-jobs-empty"
                  >
                    No jobs for this filter.
                  </td>
                </tr>
              ) : null}
              {query.data?.items.map((j) => (
                <tr key={j.id} className="align-top hover:bg-mist">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-ink">{j.type}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge>{j.status}</Badge>
                    <p className="mt-1 text-xs text-ink-muted">{j.progress}%</p>
                  </td>
                  <td className="px-5 py-3.5 tabular-nums text-ink">
                    {j.attemptCount}/{j.maxAttempts}
                  </td>
                  <td className="px-5 py-3.5 text-ink-muted">
                    <p>{new Date(j.createdAt).toLocaleString()}</p>
                    {j.finishedAt ? (
                      <p className="text-xs">
                        Done {new Date(j.finishedAt).toLocaleString()}
                      </p>
                    ) : null}
                  </td>
                  <td className="max-w-xs px-5 py-3.5 text-ink-muted">
                    {j.errorMessage ? (
                      <p className="line-clamp-3 text-danger">{j.errorMessage}</p>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {query.data ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm">
            <p className="text-ink-muted">
              Page {query.data.page} of {query.data.totalPages} ·{" "}
              {query.data.total} total
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                disabled={query.data.page <= 1}
                onClick={() => goPage(query.data!.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                disabled={query.data.page >= query.data.totalPages}
                onClick={() => goPage(query.data!.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </AdminPanel>
    </div>
  );
}
