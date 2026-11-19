import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { listAdminUsers } from "@/services/admin";
import { ApiClientError } from "@/services/api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AdminPageHeader,
  AdminPanel,
  adminFieldClass,
  adminLabelClass,
} from "./admin-ui";

export function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page") || 1) || 1);
  const qParam = params.get("q") ?? "";
  const [qDraft, setQDraft] = useState(qParam);

  useEffect(() => {
    setQDraft(qParam);
  }, [qParam]);

  const query = useQuery({
    queryKey: ["admin", "users", page, qParam],
    queryFn: ({ signal }) =>
      listAdminUsers({
        page,
        pageSize: 20,
        q: qParam || undefined,
        signal,
      }),
  });

  const error =
    query.error instanceof ApiClientError
      ? query.error.message
      : query.isError
        ? "Failed to load users"
        : null;

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    const trimmed = qDraft.trim();
    if (trimmed) next.set("q", trimmed);
    else next.delete("q");
    next.set("page", "1");
    setParams(next);
  }

  function goPage(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(nextPage));
    setParams(next);
  }

  return (
    <div className="grid gap-7" data-testid="admin-users">
      <AdminPageHeader
        eyebrow="Directory"
        title="Users"
        description="Search and open any account. Credits and roles stay in sync with live admin APIs."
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

      <form
        onSubmit={applySearch}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className={`${adminLabelClass} min-w-0 flex-1`}>
          Search email or name
          <input
            className={adminFieldClass}
            name="q"
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder="e.g. alex@example.com"
            data-testid="admin-user-search"
          />
        </label>
        <Button type="submit">Search</Button>
      </form>

      {error ? (
        <Alert tone="error">
          <p className="font-medium">Users unavailable</p>
          <p className="mt-1">{error}</p>
        </Alert>
      ) : null}

      <AdminPanel padding={false}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-ink-muted">
              <tr>
                <th className="px-5 py-3.5 font-medium">User</th>
                <th className="px-5 py-3.5 font-medium">Role</th>
                <th className="px-5 py-3.5 font-medium">Credits</th>
                <th className="px-5 py-3.5 font-medium">Created</th>
                <th className="px-5 py-3.5 font-medium"> </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {query.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-ink-muted">
                    Loading users…
                  </td>
                </tr>
              ) : null}
              {!query.isLoading && (query.data?.items.length ?? 0) === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-6 text-ink-muted"
                    data-testid="admin-users-empty"
                  >
                    {qParam
                      ? "No users matched that search."
                      : "No users found."}
                  </td>
                </tr>
              ) : null}
              {query.data?.items.map((u) => (
                <tr key={u.id} className="hover:bg-mist">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-ink">{u.email}</p>
                    <p className="text-ink-muted">{u.fullName || "—"}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge
                      className={
                        u.role === "ADMIN"
                          ? "border-accent/30 bg-accent-soft text-accent-strong"
                          : "border-line bg-mist text-ink-soft"
                      }
                    >
                      {u.role}
                    </Badge>
                    {!u.isActive ? (
                      <span className="ml-2 text-xs text-danger">inactive</span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5 tabular-nums text-ink">
                    {u.creditBalance}
                  </td>
                  <td className="px-5 py-3.5 text-ink-muted">
                    {new Date(u.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      to={`/admin/users/${u.id}`}
                      className="font-medium text-accent-strong hover:underline"
                    >
                      Open
                    </Link>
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
