import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import type { CreditPurchaseEnquiryStatus } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import * as adminApi from "@/services/admin";
import { AdminPageHeader, AdminPanel } from "./admin-ui";

const STATUSES: Array<"" | CreditPurchaseEnquiryStatus> = [
  "",
  "PENDING",
  "CONTACTED",
  "FULFILLED",
  "CANCELLED",
];

function formatUsd(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function AdminCreditEnquiriesPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page") || 1) || 1);
  const status = (params.get("status") ?? "") as "" | CreditPurchaseEnquiryStatus;
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["admin", "credit-enquiries", page, status],
    queryFn: ({ signal }) =>
      adminApi.listAdminCreditEnquiries({
        page,
        pageSize: 20,
        status: status || undefined,
        signal,
      }),
  });

  const update = useMutation({
    mutationFn: (input: {
      id: string;
      status?: CreditPurchaseEnquiryStatus;
    }) => adminApi.updateAdminCreditEnquiry(input.id, { status: input.status }),
    onSuccess: async () => {
      setError(null);
      await qc.invalidateQueries({ queryKey: ["admin", "credit-enquiries"] });
    },
    onError: (e) => setError(errMessage(e, "Could not update enquiry")),
  });

  const fulfill = useMutation({
    mutationFn: (id: string) => adminApi.fulfillAdminCreditEnquiry(id),
    onSuccess: async () => {
      setError(null);
      await qc.invalidateQueries({ queryKey: ["admin", "credit-enquiries"] });
      await qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => setError(errMessage(e, "Could not fulfill enquiry")),
  });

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
    <div className="grid gap-7" data-testid="admin-credit-enquiries">
      <AdminPageHeader
        eyebrow="Sales inbox"
        title="Credit enquiries"
        description="Buy-credit requests from users. Contact them by email to arrange payment, then fulfill to add credits."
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

      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Enquiry status filter">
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

      <AdminPanel padding={false}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-ink-muted">
              <tr>
                <th className="px-5 py-3.5 font-medium">User</th>
                <th className="px-5 py-3.5 font-medium">Credits</th>
                <th className="px-5 py-3.5 font-medium">Quote</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Submitted</th>
                <th className="px-5 py-3.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {query.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-ink-muted">
                    Loading enquiries…
                  </td>
                </tr>
              ) : null}
              {!query.isLoading && (query.data?.items.length ?? 0) === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-6 text-ink-muted"
                    data-testid="admin-credit-enquiries-empty"
                  >
                    No enquiries for this filter.
                  </td>
                </tr>
              ) : null}
              {query.data?.items.map((item) => {
                const busy =
                  (update.isPending && update.variables?.id === item.id) ||
                  (fulfill.isPending && fulfill.variables === item.id);
                return (
                  <tr key={item.id} className="align-top hover:bg-mist">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">
                        {item.userEmail ?? "Unknown user"}
                      </p>
                      <p className="text-ink-muted">
                        {item.userFullName || "—"}
                      </p>
                      {item.note ? (
                        <p className="mt-1 text-xs text-ink-soft">{item.note}</p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-ink">
                      {item.creditsRequested.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-ink">
                      {formatUsd(item.quotedUsdCents)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge>{item.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-2">
                        {item.status === "PENDING" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                            disabled={busy}
                            onClick={() =>
                              update.mutate({
                                id: item.id,
                                status: "CONTACTED",
                              })
                            }
                          >
                            Mark contacted
                          </Button>
                        ) : null}
                        {item.status === "PENDING" ||
                        item.status === "CONTACTED" ? (
                          <>
                            <Button
                              size="sm"
                              disabled={busy}
                              loading={
                                fulfill.isPending && fulfill.variables === item.id
                              }
                              onClick={() => fulfill.mutate(item.id)}
                            >
                              Fulfill &amp; credit
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                              disabled={busy}
                              onClick={() =>
                                update.mutate({
                                  id: item.id,
                                  status: "CANCELLED",
                                })
                              }
                            >
                              Cancel
                            </Button>
                          </>
                        ) : null}
                        {item.userEmail ? (
                          <a
                            href={`mailto:${item.userEmail}?subject=${encodeURIComponent(
                              `Credit purchase — ${item.creditsRequested} credits`,
                            )}`}
                            className="inline-flex items-center rounded-full border border-line bg-mist px-3 py-1.5 text-xs font-semibold text-accent-strong hover:bg-white/10"
                          >
                            Email user
                          </a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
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
