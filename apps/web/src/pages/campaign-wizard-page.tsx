import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AttachedAssets } from "@/components/campaigns/attached-assets";
import { CampaignAssetPicker } from "@/components/campaigns/campaign-asset-picker";
import {
  InfoFields,
  ProductFields,
  StrategyFields,
  campaignToForm,
  emptyCampaignForm,
  formToPayload,
  validateCampaignForm,
  type CampaignFormState,
} from "@/components/campaigns/campaign-form";
import { ReadinessPanel } from "@/components/campaigns/readiness-panel";
import { PageHeader } from "@/components/studio/page-header";
import { StatusBadge } from "@/components/studio/status-badge";
import { errMessage, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import * as campaignsApi from "@/services/campaigns";
import type { Campaign } from "@/services/campaigns";

const STEPS = [
  { id: 1, label: "Campaign info" },
  { id: 2, label: "Product & offer" },
  { id: 3, label: "Assets" },
  { id: 4, label: "Strategy" },
  { id: 5, label: "Review" },
] as const;

export function CampaignWizardPage() {
  const [params] = useSearchParams();
  const draftId = params.get("id") ?? "";
  /**
   * Lock the resume id from the first render only. Assigning `?id=` after the
   * first save must not remount the wizard (that reset the step back to 1).
   */
  const [resumeId] = useState(() => draftId);
  const existing = useQuery({
    queryKey: ["campaigns", "detail", resumeId],
    queryFn: () => campaignsApi.getCampaign(resumeId),
    enabled: Boolean(resumeId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  if (resumeId && existing.isLoading) {
    return <p className="text-sm text-ink-soft">Loading draft…</p>;
  }
  if (resumeId && (existing.isError || !existing.data)) {
    return (
      <div className="grid gap-4">
        <Alert tone="error">{errMessage(existing.error, "Draft campaign not found")}</Alert>
        <div>
          <Link to="/app/campaigns/new">
            <Button variant="secondary">Start a new campaign</Button>
          </Link>
        </div>
      </div>
    );
  }
  return <Wizard initial={existing.data ?? null} />;
}

function Wizard({ initial }: { initial: Campaign | null }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [, setParams] = useSearchParams();
  const [step, setStep] = useState<number>(1);
  const [campaign, setCampaign] = useState<Campaign | null>(initial);
  const [form, setForm] = useState<CampaignFormState>(
    initial ? campaignToForm(initial) : emptyCampaignForm,
  );
  const [error, setError] = useState<string | null>(null);

  const update: <K extends keyof CampaignFormState>(key: K, value: CampaignFormState[K]) => void = (
    key,
    value,
  ) => setForm((f) => ({ ...f, [key]: value }));

  const campaignId = campaign?.id ?? "";

  const assets = useQuery({
    queryKey: ["campaigns", "assets", campaignId],
    queryFn: () => campaignsApi.listCampaignAssets(campaignId),
    enabled: Boolean(campaignId),
  });
  const readiness = useQuery({
    queryKey: ["campaigns", "readiness", campaignId],
    queryFn: () => campaignsApi.getCampaignReadiness(campaignId),
    enabled: Boolean(campaignId) && step === 5,
  });

  const refreshAssets = () => {
    void qc.invalidateQueries({ queryKey: ["campaigns", "assets", campaignId] });
    void qc.invalidateQueries({ queryKey: ["campaigns", "readiness", campaignId] });
    void qc.invalidateQueries({ queryKey: ["campaigns", "list"] });
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload = formToPayload(form);
      if (!campaign) {
        return campaignsApi.createCampaign({ ...payload, name: payload.name ?? form.name.trim() });
      }
      return campaignsApi.updateCampaign(campaign.id, payload);
    },
    onSuccess: (saved) => {
      const wasNew = !campaign;
      setCampaign(saved);
      qc.setQueryData(["campaigns", "detail", saved.id], saved);
      void qc.invalidateQueries({ queryKey: ["campaigns", "list"] });
      if (wasNew) setParams({ id: saved.id }, { replace: true });
    },
    onError: (e) => setError(errMessage(e, "Could not save campaign")),
  });

  const activate = useMutation({
    mutationFn: () => campaignsApi.changeCampaignStatus(campaignId, "ACTIVE"),
    onSuccess: (res) => {
      qc.setQueryData(["campaigns", "detail", res.campaign.id], res.campaign);
      void qc.invalidateQueries({ queryKey: ["campaigns"] });
      navigate(`/app/campaigns/${res.campaign.id}`);
    },
    onError: (e) => setError(errMessage(e, "Could not activate campaign")),
  });

  async function next() {
    setError(null);
    const problem = validateCampaignForm(form);
    if (step !== 3 && problem) return setError(problem);
    if (step === 3 && !campaign) return setError("Save the campaign info first.");
    if (step !== 3 && step !== 5) {
      try {
        await save.mutateAsync();
      } catch {
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  }

  function goTo(target: number) {
    if (target > 1 && !campaign) return;
    setError(null);
    setStep(target);
  }

  const busy = save.isPending || activate.isPending;

  return (
    <div className="grid gap-6" data-testid="campaign-wizard">
      <div className="grid gap-2">
        <Link
          to="/app/campaigns"
          className="w-fit text-sm font-medium text-ink-soft transition hover:text-accent hover:underline"
        >
          ← Campaign Studio
        </Link>
        <PageHeader
          title="New campaign"
          titleAs="h2"
          description="Draft saves as you go."
        />
      </div>

      <ol className="flex flex-wrap gap-2" data-testid="wizard-steps">
        {STEPS.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              data-testid={`wizard-step-${s.id}`}
              aria-current={step === s.id ? "step" : undefined}
              disabled={s.id > 1 && !campaign}
              onClick={() => goTo(s.id)}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-50",
                step === s.id
                  ? "border-accent bg-accent font-semibold text-white shadow-xs"
                  : s.id < step
                    ? "border-accent/30 bg-accent-soft text-accent-strong hover:bg-accent-soft/70"
                    : "border-line bg-surface text-ink-soft hover:bg-mist",
              )}
            >
              <span className="tabular-nums">{s.id}</span>
              {s.label}
            </button>
          </li>
        ))}
      </ol>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Card className="grid gap-5">
        {step === 1 ? (
          <>
            <h3 className="font-semibold text-ink">Campaign info</h3>
            <InfoFields form={form} update={update} />
          </>
        ) : null}
        {step === 2 ? (
          <>
            <h3 className="font-semibold text-ink">Product &amp; offer</h3>
            <ProductFields form={form} update={update} />
          </>
        ) : null}
        {step === 3 ? (
          <>
            <h3 className="font-semibold text-ink">Link assets</h3>
            <p className="text-sm text-ink-soft">
              Attach what you already created. Links never copy or change the originals.
            </p>
            {campaign ? (
              <CampaignAssetPicker
                campaignId={campaign.id}
                assets={assets.data ?? []}
                onChanged={refreshAssets}
              />
            ) : null}
          </>
        ) : null}
        {step === 4 ? (
          <>
            <h3 className="font-semibold text-ink">Strategy</h3>
            <StrategyFields form={form} update={update} />
          </>
        ) : null}
        {step === 5 ? (
          <ReviewStep
            form={form}
            campaign={campaign}
            assets={assets.data ?? []}
            readinessLoading={readiness.isLoading}
            readiness={readiness.data}
            readinessError={readiness.isError ? errMessage(readiness.error) : null}
          />
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          data-testid="wizard-back"
          disabled={step === 1 || busy}
          onClick={() => goTo(step - 1)}
        >
          Back
        </Button>
        {step < 5 ? (
          <Button data-testid="wizard-next" loading={save.isPending} onClick={() => void next()}>
            {step === 3 ? "Continue" : "Save & continue"}
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              data-testid="wizard-save-draft"
              disabled={busy || !campaign}
              onClick={() => campaign && navigate(`/app/campaigns/${campaign.id}`)}
            >
              Keep as draft
            </Button>
            <Button
              data-testid="wizard-activate"
              loading={activate.isPending}
              disabled={!campaign || readiness.data?.canActivate === false}
              onClick={() => {
                setError(null);
                activate.mutate();
              }}
            >
              Activate campaign
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ReviewStep({
  form,
  campaign,
  assets,
  readiness,
  readinessLoading,
  readinessError,
}: {
  form: CampaignFormState;
  campaign: Campaign | null;
  assets: Awaited<ReturnType<typeof campaignsApi.listCampaignAssets>>;
  readiness: Awaited<ReturnType<typeof campaignsApi.getCampaignReadiness>> | undefined;
  readinessLoading: boolean;
  readinessError: string | null;
}) {
  const rows: Array<[string, string]> = [
    ["Name", form.name],
    ["Objective", form.objective],
    ["Audience", form.targetAudience],
    ["Niche", form.marketNiche],
    ["Dates", [form.startDate && formatDate(form.startDate), form.endDate && formatDate(form.endDate)].filter(Boolean).join(" → ")],
    ["Product", form.productName],
    ["Vendor", form.vendorName],
    ["Affiliate URL", form.affiliateUrl],
    ["Tracking URL", form.trackingUrl],
    ["Price", form.productPrice],
    ["Commission", form.commissionInfo],
    ["Core angle", form.coreAngle],
    ["CTA", form.callToAction],
    ["Traffic sources", form.trafficSources.join(", ")],
  ];
  return (
    <div className="grid gap-5" data-testid="wizard-review">
      <div className="flex items-center gap-3">
        <h3 className="font-semibold text-ink">Review</h3>
        {campaign ? <StatusBadge status={campaign.status} /> : <Badge>Unsaved</Badge>}
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="w-32 shrink-0 font-medium text-ink-soft">{k}</dt>
            <dd className="min-w-0 break-words text-ink">{v || <span className="text-ink-soft">Not set</span>}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-2">
        <p className="text-sm font-medium text-ink-soft">Linked assets</p>
        <AttachedAssets assets={assets} />
      </div>
      <ReadinessPanel
        readiness={readiness}
        loading={readinessLoading}
        error={readinessError}
      />
    </div>
  );
}
