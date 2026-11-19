import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { listAdminJobs, listAdminUsers } from "@/services/admin";
import { ApiClientError } from "@/services/api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminMetric, AdminPageHeader, AdminPanel } from "./admin-ui";

const JOB_STATUSES = ["QUEUED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"] as const;

function jobTone(status: string): "ok" | "warn" | "danger" | "muted" | "default" {
  switch (status) {
    case "SUCCEEDED":
      return "ok";
    case "FAILED":
      return "danger";
    case "RUNNING":
      return "default";
    case "QUEUED":
      return "warn";
    default:
      return "muted";
  }
}

export function AdminOverviewPage() {
  const users = useQuery({
    queryKey: ["admin", "overview", "users"],
    queryFn: ({ signal }) => listAdminUsers({ page: 1, pageSize: 5, signal }),
  });

  const jobs = useQuery({
    queryKey: ["admin", "overview", "jobs"],
    queryFn: ({ signal }) => listAdminJobs({ page: 1, pageSize: 8, signal }),
  });

  const statusCounts = useQuery({
    queryKey: ["admin", "overview", "job-status-counts"],
    queryFn: async ({ signal }) => {
      const rows = await Promise.all(
        JOB_STATUSES.map(async (status) => {
          const page = await listAdminJobs({
            page: 1,
            pageSize: 1,
            status,
            signal,
          });
          return [status, page.total] as const;
        }),
      );
      return Object.fromEntries(rows) as Record<(typeof JOB_STATUSES)[number], number>;
    },
  });

  const error =
    (users.error instanceof ApiClientError && users.error.message) ||
    (jobs.error instanceof ApiClientError && jobs.error.message) ||
    (statusCounts.error instanceof ApiClientError &&
      statusCounts.error.message) ||
    null;

  const refreshing =
    users.isFetching || jobs.isFetching || statusCounts.isFetching;

  return (
    <div className="grid gap-7" data-testid="admin-overview">
      <AdminPageHeader
        eyebrow="Operations"
        title="Command center"
        description="Live totals from admin APIs — users, invites, and background jobs at a glance."
        actions={
          <Button
            variant="secondary"
            className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
            loading={refreshing}
            onClick={() => {
              void users.refetch();
              void jobs.refetch();
              void statusCounts.refetch();
            }}
          >
            Refresh
          </Button>
        }
      />

      {error ? (
        <Alert tone="error">
          <p className="font-medium">Could not load overview</p>
          <p className="mt-1">{error}</p>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          testId="admin-metric-users"
          label="Registered users"
          value={users.isLoading ? "…" : (users.data?.total ?? "—")}
        />
        <AdminMetric
          testId="admin-metric-jobs"
          label="Background jobs"
          value={jobs.isLoading ? "…" : (jobs.data?.total ?? "—")}
        />
        <AdminMetric
          label="Running / queued"
          value={
            statusCounts.isLoading
              ? "…"
              : `${statusCounts.data?.RUNNING ?? 0} / ${statusCounts.data?.QUEUED ?? 0}`
          }
        />
        <AdminMetric
          label="Failed jobs"
          value={
            statusCounts.isLoading ? "…" : (statusCounts.data?.FAILED ?? 0)
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminPanel padding={false}>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <p className="font-semibold text-ink">Recent users</p>
            <Link
              className="text-sm font-medium text-accent-strong hover:underline"
              to="/admin/users"
            >
              View all
            </Link>
          </div>
          {users.isLoading ? (
            <p className="px-5 py-4 text-sm text-ink-muted">Loading…</p>
          ) : null}
          {!users.isLoading && (users.data?.items.length ?? 0) === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-muted">No users yet.</p>
          ) : null}
          <ul className="divide-y divide-white/8">
            {users.data?.items.map((u) => (
              <li key={u.id}>
                <Link
                  to={`/admin/users/${u.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm transition hover:bg-mist"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{u.email}</p>
                    <p className="text-ink-muted">
                      {u.fullName || "—"} · {u.creditBalance} credits
                    </p>
                  </div>
                  <Badge
                    className={
                      u.role === "ADMIN"
                        ? "border-accent/30 bg-accent-soft text-accent-strong"
                        : "border-line bg-mist text-ink-soft"
                    }
                  >
                    {u.role}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        </AdminPanel>

        <AdminPanel padding={false}>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <p className="font-semibold text-ink">Recent jobs</p>
            <Link
              className="text-sm font-medium text-accent-strong hover:underline"
              to="/admin/jobs"
            >
              View all
            </Link>
          </div>
          {jobs.isLoading ? (
            <p className="px-5 py-4 text-sm text-ink-muted">Loading…</p>
          ) : null}
          {!jobs.isLoading && (jobs.data?.items.length ?? 0) === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-muted">No jobs yet.</p>
          ) : null}
          <ul className="divide-y divide-white/8">
            {jobs.data?.items.map((j) => (
              <li
                key={j.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{j.type}</p>
                  <p className="truncate text-ink-muted">
                    {new Date(j.createdAt).toLocaleString()}
                  </p>
                </div>
                <Badge tone={jobTone(j.status)}>{j.status}</Badge>
              </li>
            ))}
          </ul>
        </AdminPanel>
      </div>
    </div>
  );
}
