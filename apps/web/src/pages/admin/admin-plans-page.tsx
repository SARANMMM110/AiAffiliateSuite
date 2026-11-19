import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Plan, PlanCode, PlanTier } from "@aas/shared";
import { Building2, Coins, UserRound } from "lucide-react";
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

export function AdminPlansPage() {
  const qc = useQueryClient();
  const [tier, setTier] = useState<PlanTier>("TIER1");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedCode, setSavedCode] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plans = useQuery({
    queryKey: ["admin", "plans"],
    queryFn: ({ signal }) => adminApi.listAdminPlans(signal),
  });

  const tierPlans = useMemo(
    () => (plans.data?.plans ?? []).filter((p) => p.tier === tier),
    [plans.data?.plans, tier],
  );

  useEffect(() => {
    if (!plans.data?.plans) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const plan of plans.data.plans) {
        if (next[plan.code] === undefined) {
          next[plan.code] = String(plan.monthlyCredits);
        }
      }
      return next;
    });
  }, [plans.data?.plans]);

  const saveMutation = useMutation({
    mutationFn: ({
      planCode,
      monthlyCredits,
    }: {
      planCode: PlanCode;
      monthlyCredits: number;
    }) => adminApi.updateAdminPlanCredits(planCode, monthlyCredits),
    onSuccess: async (data) => {
      setError(null);
      setSavedCode(data.plan.code);
      setDrafts((prev) => ({
        ...prev,
        [data.plan.code]: String(data.plan.monthlyCredits),
      }));
      await qc.invalidateQueries({ queryKey: ["admin", "plans"] });
    },
    onError: (e) => setError(errMessage(e, "Could not update credit limit")),
  });

  function draftValue(plan: Plan) {
    return drafts[plan.code] ?? String(plan.monthlyCredits);
  }

  function isDirty(plan: Plan) {
    const n = Number(draftValue(plan));
    return Number.isInteger(n) && n !== plan.monthlyCredits;
  }

  function savePlan(plan: Plan) {
    setSavedCode(null);
    setError(null);
    const n = Number(draftValue(plan));
    if (!Number.isInteger(n) || n < 0) {
      setError("Credit limit must be a whole number ≥ 0.");
      return;
    }
    saveMutation.mutate({ planCode: plan.code, monthlyCredits: n });
  }

  return (
    <div className="grid gap-7" data-testid="admin-plans">
      <AdminPageHeader
        eyebrow="Billing"
        title="Plan credits"
        description="Set one-time included credits for every plan across all three tiers. New signups and invites receive this balance once — extra credits are bought separately."
        actions={
          <Button
            variant="secondary"
            className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
            loading={plans.isFetching}
            onClick={() => void plans.refetch()}
          >
            Refresh
          </Button>
        }
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {savedCode ? (
        <Alert tone="success">
          Updated credit limit for {savedCode}.
        </Alert>
      ) : null}

      <div
        className="grid gap-3 sm:grid-cols-3"
        role="tablist"
        aria-label="Plan tiers"
        data-testid="plans-tier-menu"
      >
        {TIER_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === tier;
          const count =
            plans.data?.plans.filter((p) => p.tier === tab.id).length ?? 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`plans-tier-${tab.id}`}
              onClick={() => {
                setTier(tab.id);
                setSavedCode(null);
                setError(null);
              }}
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
                {tab.hint} · {count} {count === 1 ? "plan" : "plans"}
              </span>
            </button>
          );
        })}
      </div>

      <AdminPanel padding={false}>
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-accent/30 bg-accent-soft text-accent-strong">
            <Coins className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-ink">
              {TIER_TABS.find((t) => t.id === tier)?.label} credit limits
            </h3>
            <p className="text-sm text-ink-muted">
              One-time included credits for future registrations on that plan.
            </p>
          </div>
        </div>

        {plans.isLoading ? (
          <p className="px-5 py-6 text-sm text-ink-muted">Loading plans…</p>
        ) : null}

        {!plans.isLoading && tierPlans.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-muted" data-testid="admin-plans-empty">
            No plans in this tier.
          </p>
        ) : null}

        <ul className="divide-y divide-white/8">
          {tierPlans.map((plan) => {
            const dirty = isDirty(plan);
            const saving =
              saveMutation.isPending &&
              saveMutation.variables?.planCode === plan.code;
            return (
              <li
                key={plan.id}
                className="grid gap-4 px-5 py-5 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] sm:items-end"
                data-testid={`admin-plan-row-${plan.code}`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{plan.name}</p>
                    <Badge className="border-line bg-mist text-ink-soft">
                      {plan.code}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{plan.description}</p>
                  <p className="mt-2 text-xs text-ink-muted">
                    Current:{" "}
                    <span className="tabular-nums text-ink-soft">
                      {plan.monthlyCredits.toLocaleString()}
                    </span>{" "}
                    included credits (one-time)
                  </p>
                </div>

                <label className={adminLabelClass}>
                  Included credits
                  <input
                    className={adminFieldClass}
                    inputMode="numeric"
                    value={draftValue(plan)}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [plan.code]: e.target.value,
                      }))
                    }
                    data-testid={`admin-plan-credits-${plan.code}`}
                  />
                </label>

                <Button
                  disabled={!dirty || saving}
                  loading={saving}
                  onClick={() => savePlan(plan)}
                  data-testid={`admin-plan-save-${plan.code}`}
                >
                  Save
                </Button>
              </li>
            );
          })}
        </ul>
      </AdminPanel>
    </div>
  );
}
