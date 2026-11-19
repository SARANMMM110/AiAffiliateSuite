import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  adjustAdminUserCredits,
  getAdminUser,
} from "@/services/admin";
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

export function AdminUserDetailPage() {
  const { userId = "" } = useParams();
  const qc = useQueryClient();
  const detail = useQuery({
    queryKey: ["admin", "user", userId],
    queryFn: ({ signal }) => getAdminUser(userId, signal),
    enabled: Boolean(userId),
  });

  const [amountText, setAmountText] = useState("10");
  const [description, setDescription] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const amount = useMemo(() => {
    const n = Number(amountText);
    return Number.isInteger(n) ? n : NaN;
  }, [amountText]);

  const expectedBalance = useMemo(() => {
    if (!detail.data || !Number.isInteger(amount) || amount === 0) return null;
    return detail.data.user.creditBalance + amount;
  }, [amount, detail.data]);

  const adjust = useMutation({
    mutationFn: () =>
      adjustAdminUserCredits(userId, {
        amount,
        description: description.trim(),
      }),
    onSuccess: async (result) => {
      setSuccessMsg(
        `Adjusted by ${result.transaction.amount}. New balance: ${result.balance}.`,
      );
      setConfirmOpen(false);
      setDescription("");
      await qc.invalidateQueries({ queryKey: ["admin", "user", userId] });
      await qc.invalidateQueries({ queryKey: ["admin", "users"] });
      await qc.invalidateQueries({ queryKey: ["admin", "overview"] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFormError(
        err instanceof ApiClientError ? err.message : "Adjustment failed",
      );
    },
  });

  function openConfirm() {
    setFormError(null);
    setSuccessMsg(null);
    if (!Number.isInteger(amount) || amount === 0) {
      setFormError("Enter a non-zero integer amount (negative to deduct).");
      return;
    }
    if (description.trim().length < 3) {
      setFormError("Provide a reason of at least 3 characters.");
      return;
    }
    setConfirmOpen(true);
  }

  const loadError =
    detail.error instanceof ApiClientError
      ? detail.error.message
      : detail.isError
        ? "Failed to load user"
        : null;

  return (
    <div className="grid gap-7" data-testid="admin-user-detail">
      <AdminPageHeader
        eyebrow="Directory"
        title="User detail"
        description="Profile, usage counts, and ledger-backed credit adjustments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/users"
              className="rounded-full border border-line bg-mist px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-white/10 hover:text-ink"
            >
              ← Users
            </Link>
            <Button
              variant="secondary"
              className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
              loading={detail.isFetching}
              onClick={() => void detail.refetch()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {loadError ? <Alert tone="error">{loadError}</Alert> : null}
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {successMsg ? <Alert tone="success">{successMsg}</Alert> : null}

      {detail.isLoading ? (
        <p className="text-sm text-ink-muted">Loading user…</p>
      ) : null}

      {detail.data ? (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <AdminPanel className="lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    Profile
                  </p>
                  <p className="mt-2 font-display text-2xl text-ink">
                    {detail.data.user.fullName || "Unnamed user"}
                  </p>
                  <p className="text-ink-muted">{detail.data.user.email}</p>
                </div>
                <Badge
                  className={
                    detail.data.user.role === "ADMIN"
                      ? "border-accent/30 bg-accent-soft text-accent-strong"
                      : "border-line bg-mist text-ink-soft"
                  }
                >
                  {detail.data.user.role}
                </Badge>
              </div>
              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-ink-muted">Active</dt>
                  <dd className="text-ink">
                    {detail.data.user.isActive ? "Yes" : "No"}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Created</dt>
                  <dd className="text-ink">
                    {new Date(detail.data.user.createdAt).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Updated</dt>
                  <dd className="text-ink">
                    {new Date(detail.data.user.updatedAt).toLocaleString()}
                  </dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-2 text-xs">
                <Badge className="border-line bg-mist text-ink-soft">
                  Projects {detail.data.user.counts.projects}
                </Badge>
                <Badge className="border-line bg-mist text-ink-soft">
                  Pages {detail.data.user.counts.pages}
                </Badge>
                <Badge className="border-line bg-mist text-ink-soft">
                  Videos {detail.data.user.counts.videoProjects}
                </Badge>
                <Badge className="border-line bg-mist text-ink-soft">
                  Campaigns {detail.data.user.counts.emailCampaigns}
                </Badge>
                <Badge className="border-line bg-mist text-ink-soft">
                  Jobs {detail.data.user.counts.backgroundJobs}
                </Badge>
              </div>
            </AdminPanel>

            <AdminPanel data-testid="admin-credit-panel">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Credit balance
              </p>
              <p className="mt-2 text-4xl font-semibold tabular-nums text-ink">
                {detail.data.user.creditBalance}
              </p>
              <p className="mt-4 text-sm text-ink-muted">
                Adjustments create an{" "}
                <span className="font-medium text-ink">ADMIN_ADJUSTMENT</span>{" "}
                ledger row (never a silent balance overwrite).
              </p>
              <div className="mt-4 grid gap-3">
                <label className={adminLabelClass}>
                  Amount (negative deducts)
                  <input
                    className={adminFieldClass}
                    name="amount"
                    inputMode="numeric"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    data-testid="admin-credit-amount"
                  />
                </label>
                <label className={adminLabelClass}>
                  Reason
                  <input
                    className={adminFieldClass}
                    name="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Why is this adjustment needed?"
                    data-testid="admin-credit-reason"
                  />
                </label>
                <Button
                  onClick={openConfirm}
                  disabled={adjust.isPending}
                  data-testid="admin-credit-review"
                >
                  Review adjustment
                </Button>
              </div>
            </AdminPanel>
          </div>

          {confirmOpen ? (
            <AdminPanel data-testid="admin-credit-confirm">
              <p className="font-medium text-ink">Confirm credit adjustment</p>
              <ul className="mt-3 space-y-1 text-sm text-ink-soft">
                <li>
                  User:{" "}
                  <span className="text-ink">{detail.data.user.email}</span>
                </li>
                <li>
                  Current balance:{" "}
                  <span className="tabular-nums text-ink">
                    {detail.data.user.creditBalance}
                  </span>
                </li>
                <li>
                  Adjustment:{" "}
                  <span className="tabular-nums text-ink">
                    {amount > 0 ? `+${amount}` : amount}
                  </span>
                </li>
                <li>
                  Expected balance:{" "}
                  <span className="tabular-nums text-ink">
                    {expectedBalance}
                  </span>
                </li>
                <li>
                  Reason:{" "}
                  <span className="text-ink">{description.trim()}</span>
                </li>
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  loading={adjust.isPending}
                  onClick={() => adjust.mutate()}
                  data-testid="admin-credit-confirm-submit"
                >
                  Confirm adjustment
                </Button>
                <Button
                  variant="secondary"
                  className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                  disabled={adjust.isPending}
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </AdminPanel>
          ) : null}

          <AdminPanel padding={false} data-testid="admin-ledger">
            <div className="border-b border-line px-5 py-4 font-medium text-ink">
              Recent ledger
            </div>
            <div className="divide-y divide-white/8">
              {detail.data.recentLedger.length === 0 ? (
                <p className="px-5 py-4 text-sm text-ink-muted">
                  No credit transactions yet.
                </p>
              ) : null}
              {detail.data.recentLedger.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-ink">{t.description}</p>
                    <p className="text-ink-muted">
                      {t.type} · {new Date(t.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums text-ink">
                    {t.amount > 0 ? `+${t.amount}` : t.amount}
                  </p>
                </div>
              ))}
            </div>
          </AdminPanel>
        </>
      ) : null}
    </div>
  );
}
