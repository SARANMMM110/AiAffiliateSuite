import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import type { PlanCode, PlanTier } from "@aas/shared";
import { Building2, Copy, UserRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import * as adminApi from "@/services/admin";
import {
  AdminPageHeader,
  AdminPanel,
  adminFieldClass,
  adminLabelClass,
} from "./admin-ui";

const TIER_TABS: Array<{
  id: PlanTier;
  label: string;
  hint: string;
  icon: typeof UserRound;
}> = [
  {
    id: "TIER1",
    label: "Tier 1",
    hint: "Individual creators",
    icon: UserRound,
  },
  {
    id: "TIER2",
    label: "Tier 2",
    hint: "Agency teams",
    icon: Building2,
  },
];

export function AdminInvitesPage() {
  const qc = useQueryClient();
  const [tier, setTier] = useState<PlanTier>("TIER1");
  const [planCode, setPlanCode] = useState<PlanCode>("PERSONAL");
  const [label, setLabel] = useState("");
  const [email, setEmail] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [expiresInDays, setExpiresInDays] = useState("30");
  const [lastLink, setLastLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plans = useQuery({
    queryKey: ["admin", "plans"],
    queryFn: () => adminApi.listAdminPlans(),
  });
  const invites = useQuery({
    queryKey: ["admin", "invites"],
    queryFn: () => adminApi.listAdminInvites({ page: 1, pageSize: 50 }),
  });

  const tierPlans = useMemo(
    () => (plans.data?.plans ?? []).filter((p) => p.tier === tier),
    [plans.data?.plans, tier],
  );

  useEffect(() => {
    const first = tierPlans[0]?.code;
    if (!first) return;
    if (!tierPlans.some((p) => p.code === planCode)) {
      setPlanCode(first);
    }
  }, [tierPlans, planCode]);

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createAdminInvite({
        planCode,
        label: label.trim() || undefined,
        email: email.trim() || undefined,
        maxUses: Number(maxUses) || 1,
        expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
      }),
    onSuccess: (data) => {
      setError(null);
      setLastLink(data.invite.inviteUrl ?? null);
      void qc.invalidateQueries({ queryKey: ["admin", "invites"] });
    },
    onError: (e) => setError(errMessage(e, "Could not create invite")),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => adminApi.revokeAdminInvite(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "invites"] }),
    onError: (e) => setError(errMessage(e, "Could not revoke invite")),
  });

  return (
    <div className="grid gap-7" data-testid="admin-invites">
      <AdminPageHeader
        eyebrow="Access control"
        title="Invite links"
        description="Issue registration links by tier. Each tier has its own plan menu — nothing mixed together."
      />

      <AdminPanel>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-ink">
              Generate registration link
            </h3>
            <p className="mt-1 text-sm text-ink-muted">
              Choose a tier, then a plan inside that tier.
            </p>
          </div>
        </div>

        {error ? (
          <div className="mt-4">
            <Alert tone="error">{error}</Alert>
          </div>
        ) : null}
        {lastLink ? (
          <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3">
            <p className="text-sm font-semibold text-emerald-200">Invite ready</p>
            <p className="mt-1 break-all font-mono text-xs text-emerald-100/80">
              {lastLink}
            </p>
            <Button
              size="sm"
              className="mt-3"
              onClick={() => void navigator.clipboard.writeText(lastLink)}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy link
            </Button>
          </div>
        ) : null}

        <div
          className="mt-6 grid gap-3 sm:grid-cols-3"
          role="tablist"
          aria-label="Invite plan tiers"
          data-testid="invite-tier-menu"
        >
          {TIER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === tier;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`invite-tier-${tab.id}`}
                onClick={() => setTier(tab.id)}
                className={cn(
                  "rounded-2xl border px-4 py-4 text-left transition",
                  active
                    ? "border-accent/50 bg-accent-soft shadow-[0_0_0_1px_rgba(47,107,255,0.18)]"
                    : "border-line bg-paper hover:border-line-strong hover:bg-mist",
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-xl border",
                    active
                      ? "border-accent/35 bg-accent-soft text-accent-strong"
                      : "border-line bg-mist text-ink-muted",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span
                  className={cn(
                    "mt-3 block text-sm font-semibold",
                    active ? "text-ink" : "text-ink-soft",
                  )}
                >
                  {tab.label}
                </span>
                <span className="mt-0.5 block text-xs text-ink-muted">
                  {tab.hint}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <label className={adminLabelClass}>
            Plan
            <select
              className={adminFieldClass}
              value={planCode}
              disabled={!tierPlans.length}
              onChange={(e) => setPlanCode(e.target.value as PlanCode)}
            >
              {tierPlans.length === 0 ? (
                <option value={planCode}>No plans in this tier</option>
              ) : (
                tierPlans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </label>
          <label className={adminLabelClass}>
            Label
            <input
              className={adminFieldClass}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Launch cohort A"
            />
          </label>
          <label className={adminLabelClass}>
            Lock to email (optional)
            <input
              className={adminFieldClass}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
            />
          </label>
          <label className={adminLabelClass}>
            Max uses
            <input
              className={adminFieldClass}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
            />
          </label>
          <label className={adminLabelClass}>
            Expires in days
            <input
              className={adminFieldClass}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
            />
          </label>
        </div>

        <Button
          className="mt-6"
          onClick={() => createMutation.mutate()}
          loading={createMutation.isPending}
          disabled={!tierPlans.length}
        >
          Generate invite link
        </Button>
      </AdminPanel>

      <AdminPanel padding={false}>
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h3 className="font-semibold text-ink">Recent invites</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Newest first · revoke anytime
          </p>
        </div>
        <div className="divide-y divide-white/8">
          {(invites.data?.items ?? []).map((invite) => (
            <div
              key={invite.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink">
                    {invite.label || invite.planName}
                  </p>
                  <Badge className="border-line bg-mist text-ink">
                    {invite.planCode}
                  </Badge>
                  <Badge
                    tone={invite.status === "ACTIVE" ? "ok" : "muted"}
                  >
                    {invite.status}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-muted">
                  {invite.useCount}/{invite.maxUses} uses
                  {invite.email ? ` · ${invite.email}` : ""}
                  {invite.expiresAt
                    ? ` · expires ${new Date(invite.expiresAt).toLocaleDateString()}`
                    : ""}
                </p>
              </div>
              {invite.status === "ACTIVE" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                  loading={revokeMutation.isPending}
                  onClick={() => revokeMutation.mutate(invite.id)}
                >
                  Revoke
                </Button>
              ) : null}
            </div>
          ))}
          {!invites.isLoading && (invites.data?.items.length ?? 0) === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-ink-muted sm:px-6">
              No invites yet — generate your first link above.
            </p>
          ) : null}
        </div>
      </AdminPanel>
    </div>
  );
}
