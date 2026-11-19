import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { CampaignEventType, CampaignStatus } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { AttachedAssets } from "@/components/campaigns/attached-assets";
import { CampaignAssetPicker } from "@/components/campaigns/campaign-asset-picker";
import {
  InfoFields,
  ProductFields,
  StrategyFields,
  campaignToForm,
  formToPayload,
  validateCampaignForm,
  type CampaignFormState,
} from "@/components/campaigns/campaign-form";
import { ReadinessPanel } from "@/components/campaigns/readiness-panel";
import { Pagination } from "@/components/studio/pagination";
import { SectionTabs } from "@/components/studio/section-tabs";
import { StatusBadge } from "@/components/studio/status-badge";
import {
  dateInputToIso,
  errMessage,
  formatDateTime,
  labelize,
  parseOptionalNumber,
} from "@/lib/format";
import * as campaignsApi from "@/services/campaigns";
import type { Campaign } from "@/services/campaigns";

/** Mirrors the backend lifecycle (campaign.service CAMPAIGN_STATUS_TRANSITIONS). */
const TRANSITIONS: Record<
  CampaignStatus,
  Array<{ to: CampaignStatus; label: string; variant: "primary" | "secondary" | "danger" }>
> = {
  DRAFT: [
    { to: "ACTIVE", label: "Activate", variant: "primary" },
    { to: "ARCHIVED", label: "Archive", variant: "secondary" },
  ],
  ACTIVE: [
    { to: "PAUSED", label: "Pause", variant: "secondary" },
    { to: "COMPLETED", label: "Mark complete", variant: "secondary" },
    { to: "ARCHIVED", label: "Archive", variant: "secondary" },
  ],
  PAUSED: [
    { to: "ACTIVE", label: "Resume", variant: "primary" },
    { to: "COMPLETED", label: "Mark complete", variant: "secondary" },
    { to: "ARCHIVED", label: "Archive", variant: "secondary" },
  ],
  COMPLETED: [
    { to: "DRAFT", label: "Reopen as draft", variant: "secondary" },
    { to: "ARCHIVED", label: "Archive", variant: "secondary" },
  ],
  ARCHIVED: [{ to: "DRAFT", label: "Restore to draft", variant: "secondary" }],
};

type Tab = "details" | "assets" | "analytics" | "activity";

export function CampaignDetailPage() {
  const { campaignId = "" } = useParams();
  const query = useQuery({
    queryKey: ["campaigns", "detail", campaignId],
    queryFn: () => campaignsApi.getCampaign(campaignId),
    enabled: Boolean(campaignId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  if (query.isLoading) {
    return <p className="text-sm text-ink-soft" data-testid="campaign-detail-loading">Loading campaign…</p>;
  }
  if (query.isError || !query.data) {
    return (
      <div className="grid gap-4" data-testid="campaign-detail-error">
        <Alert tone="error">{errMessage(query.error, "Campaign not found")}</Alert>
        <div>
          <Link to="/app/campaigns">
            <Button variant="secondary">Back to Campaign Studio</Button>
          </Link>
        </div>
      </div>
    );
  }
  return <CampaignDetail key={query.data.id} initial={query.data} />;
}

function CampaignDetail({ initial }: { initial: Campaign }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [campaign, setCampaign] = useState(initial);
  const [form, setForm] = useState<CampaignFormState>(() => campaignToForm(initial));
  const [tab, setTab] = useState<Tab>("details");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const update: <K extends keyof CampaignFormState>(key: K, value: CampaignFormState[K]) => void = (
    key,
    value,
  ) => setForm((f) => ({ ...f, [key]: value }));

  const dirty = useMemo(
    () => JSON.stringify(formToPayload(form)) !== JSON.stringify(formToPayload(campaignToForm(campaign))),
    [form, campaign],
  );

  const applyCampaign = (next: Campaign) => {
    setCampaign(next);
    qc.setQueryData(["campaigns", "detail", next.id], next);
    void qc.invalidateQueries({ queryKey: ["campaigns", "list"] });
    void qc.invalidateQueries({ queryKey: ["campaigns", "activity", next.id] });
  };

  const assets = useQuery({
    queryKey: ["campaigns", "assets", campaign.id],
    queryFn: () => campaignsApi.listCampaignAssets(campaign.id),
  });
  const readiness = useQuery({
    queryKey: ["campaigns", "readiness", campaign.id],
    queryFn: () => campaignsApi.getCampaignReadiness(campaign.id),
  });

  const refreshAssets = () => {
    void qc.invalidateQueries({ queryKey: ["campaigns", "assets", campaign.id] });
    void qc.invalidateQueries({ queryKey: ["campaigns", "readiness", campaign.id] });
    void qc.invalidateQueries({ queryKey: ["campaigns", "activity", campaign.id] });
    void qc.invalidateQueries({ queryKey: ["campaigns", "list"] });
  };

  const save = useMutation({
    mutationFn: () => campaignsApi.updateCampaign(campaign.id, formToPayload(form)),
    onSuccess: (next) => {
      applyCampaign({ ...next, assetCount: campaign.assetCount });
      setNotice("Saved.");
      void qc.invalidateQueries({ queryKey: ["campaigns", "readiness", campaign.id] });
    },
    onError: (e) => setError(errMessage(e, "Save failed")),
  });

  const transition = useMutation({
    mutationFn: (to: CampaignStatus) => campaignsApi.changeCampaignStatus(campaign.id, to),
    onSuccess: (res) => {
      applyCampaign({ ...res.campaign, assetCount: campaign.assetCount });
      setNotice(`Status is now ${res.campaign.status}.`);
      void qc.invalidateQueries({ queryKey: ["campaigns", "readiness", campaign.id] });
      void qc.invalidateQueries({ queryKey: ["campaigns", "analytics", campaign.id] });
    },
    onError: (e) => setError(errMessage(e, "Status change failed")),
  });

  const duplicate = useMutation({
    mutationFn: () => campaignsApi.duplicateCampaign(campaign.id),
    onSuccess: (copy) => {
      void qc.invalidateQueries({ queryKey: ["campaigns", "list"] });
      navigate(`/app/campaigns/${copy.id}`);
    },
    onError: (e) => setError(errMessage(e, "Duplicate failed")),
  });

  const remove = useMutation({
    mutationFn: () => campaignsApi.deleteCampaign(campaign.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["campaigns"] });
      navigate("/app/campaigns");
    },
    onError: (e) => setError(errMessage(e, "Delete failed")),
  });

  const detach = useMutation({
    mutationFn: (assetId: string) => campaignsApi.detachCampaignAsset(campaign.id, assetId),
    onSuccess: refreshAssets,
    onError: (e) => setError(errMessage(e, "Could not detach asset")),
  });

  const tabs: Array<[Tab, string]> = [
    ["details", "Details"],
    ["assets", `Assets${assets.data ? ` (${assets.data.length})` : ""}`],
    ["analytics", "Analytics"],
    ["activity", "Activity"],
  ];

  return (
    <div className="grid gap-6" data-testid="campaign-detail">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/70 pb-5">
        <div>
          <Link to="/app/campaigns" className="text-sm font-medium text-ink-soft transition hover:text-accent hover:underline">
            ← Campaign Studio
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="font-display text-4xl text-ink">{campaign.name}</h2>
            <StatusBadge status={campaign.status} />
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Created {formatDateTime(campaign.createdAt)} · updated {formatDateTime(campaign.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="campaign-actions">
          {TRANSITIONS[campaign.status].map((t) => (
            <Button
              key={t.to}
              variant={t.variant}
              data-testid={`campaign-status-${t.to}`}
              disabled={transition.isPending}
              onClick={() => {
                setError(null);
                setNotice(null);
                transition.mutate(t.to);
              }}
            >
              {t.label}
            </Button>
          ))}
          <Button variant="secondary" loading={duplicate.isPending} onClick={() => duplicate.mutate()}>
            Duplicate
          </Button>
          <Button
            variant="danger"
            data-testid="campaign-delete"
            loading={remove.isPending}
            onClick={() => {
              if (
                confirm(
                  `Delete "${campaign.name}"? Linked assets are kept, but the campaign, its analytics events and activity history are removed.`,
                )
              ) {
                remove.mutate();
              }
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <SectionTabs
        aria-label="Campaign sections"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={tabs.map(([id, label]) => ({
          id,
          label,
          "data-testid": `campaign-detail-tab-${id}`,
        }))}
      />

      {tab === "details" ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid gap-6">
            <Card className="grid gap-4">
              <h3 className="font-semibold text-ink">Campaign info</h3>
              <InfoFields form={form} update={update} />
            </Card>
            <Card className="grid gap-4">
              <h3 className="font-semibold text-ink">Product &amp; offer</h3>
              <ProductFields form={form} update={update} />
            </Card>
            <Card className="grid gap-4">
              <h3 className="font-semibold text-ink">Strategy</h3>
              <StrategyFields form={form} update={update} />
            </Card>
          </div>
          <aside className="grid content-start gap-4 xl:sticky xl:top-4 xl:self-start">
            <Card className="grid gap-3">
              <Button
                data-testid="campaign-save"
                disabled={!dirty}
                loading={save.isPending}
                onClick={() => {
                  const problem = validateCampaignForm(form);
                  if (problem) return setError(problem);
                  setError(null);
                  setNotice(null);
                  save.mutate();
                }}
              >
                Save changes
              </Button>
              <p className="text-xs text-ink-soft">
                {dirty ? "You have unsaved changes." : "All changes saved."} Status changes use the
                buttons above.
              </p>
            </Card>
            <Card>
              <ReadinessPanel
                readiness={readiness.data}
                loading={readiness.isLoading}
                error={readiness.isError ? errMessage(readiness.error) : null}
              />
            </Card>
          </aside>
        </div>
      ) : null}

      {tab === "assets" ? (
        <div className="grid gap-6">
          <Card className="grid gap-3" data-testid="campaign-assets">
            <h3 className="font-semibold text-ink">Linked assets</h3>
            {assets.isLoading ? <p className="text-sm text-ink-soft">Loading assets…</p> : null}
            {assets.isError ? <Alert tone="error">{errMessage(assets.error)}</Alert> : null}
            <AttachedAssets
              assets={assets.data ?? []}
              detaching={detach.isPending}
              onDetach={(a) => detach.mutate(a.id)}
            />
          </Card>
          <Card className="grid gap-3">
            <h3 className="font-semibold text-ink">Add assets</h3>
            <CampaignAssetPicker
              campaignId={campaign.id}
              assets={assets.data ?? []}
              onChanged={refreshAssets}
            />
          </Card>
        </div>
      ) : null}

      {tab === "analytics" ? <AnalyticsPanel campaignId={campaign.id} /> : null}
      {tab === "activity" ? <ActivityPanel campaignId={campaign.id} /> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

const EVENT_TYPES: CampaignEventType[] = [
  "VISIT",
  "LANDING_VIEW",
  "CLICK",
  "LEAD",
  "CONVERSION",
  "EMAIL_OPEN",
  "EMAIL_CLICK",
  "OTHER",
];

function AnalyticsPanel({ campaignId }: { campaignId: string }) {
  const qc = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [eventType, setEventType] = useState<CampaignEventType>("CLICK");
  const [source, setSource] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const fromIso = dateInputToIso(from) ?? undefined;
  const toIso = to ? (dateInputToIso(to)?.replace("T00:00:00.000Z", "T23:59:59.999Z") ?? undefined) : undefined;

  const analytics = useQuery({
    queryKey: ["campaigns", "analytics", campaignId, fromIso, toIso],
    queryFn: () => campaignsApi.getCampaignAnalytics(campaignId, { from: fromIso, to: toIso }),
  });

  const record = useMutation({
    mutationFn: () =>
      campaignsApi.recordCampaignEvent(campaignId, {
        eventType,
        source: source.trim() || null,
        value: eventType === "CONVERSION" ? parseOptionalNumber(value) : null,
      }),
    onSuccess: () => {
      setError(null);
      setSource("");
      setValue("");
      void qc.invalidateQueries({ queryKey: ["campaigns", "analytics", campaignId] });
      void qc.invalidateQueries({ queryKey: ["campaigns", "activity", campaignId] });
    },
    onError: (e) => setError(errMessage(e, "Could not record event")),
  });

  const a = analytics.data;
  const externalConnected = a?.tracking.externalAffiliateTrackingConnected === true;

  return (
    <div className="grid gap-6" data-testid="campaign-analytics">
      {a && !externalConnected ? (
        <Alert tone="info" data-testid="tracking-not-connected">
          <p className="font-semibold">
            External affiliate conversion and revenue tracking is not connected.
          </p>
          <p className="mt-1">
            Clicks, conversions and earnings from your affiliate network are not imported into
            Campaign Studio. Anything below comes only from events recorded here — it is not
            your network&apos;s real performance data.
          </p>
        </Alert>
      ) : null}
      {a && externalConnected ? (
        <Alert tone="success">External affiliate tracking is connected.</Alert>
      ) : null}
      {analytics.isLoading ? <p className="text-sm text-ink-soft">Loading analytics…</p> : null}
      {analytics.isError ? (
        <Alert tone="error">{errMessage(analytics.error, "Could not load analytics")}</Alert>
      ) : null}

      <Card className="grid gap-3 md:grid-cols-2">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </Card>

      {a ? (
        <>
          {!a.tracking.hasEvents ? (
            <Card data-testid="analytics-empty">
              <p className="font-display text-2xl text-ink">No events recorded</p>
              <p className="mt-2 text-ink-soft">
                {a.tracking.notes[1] ??
                  "No events have been recorded for this period, so there are no performance figures to show."}
              </p>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="analytics-counts">
                <StatTile label="Recorded events" value={String(a.totalEvents)} />
                {EVENT_TYPES.filter((t) => a.counts[t] > 0).map((t) => (
                  <StatTile key={t} label={labelize(t)} value={String(a.counts[t])} />
                ))}
              </div>

              {a.conversions.count > 0 ? (
                <Card className="grid gap-2" data-testid="analytics-conversions">
                  <h3 className="font-semibold text-ink">Recorded conversions</h3>
                  <p className="text-sm text-ink-soft">
                    {a.conversions.count} conversion event{a.conversions.count === 1 ? "" : "s"}
                    {a.tracking.conversionRevenueAvailable && a.conversions.value !== null
                      ? ` · recorded value ${a.conversions.value.toFixed(2)}`
                      : " · no revenue value recorded"}
                    {a.conversions.conversionRate !== null
                      ? ` · rate ${(a.conversions.conversionRate * 100).toFixed(1)}% (${a.conversions.conversionRateFormula})`
                      : ""}
                  </p>
                </Card>
              ) : null}

              {a.sources.length > 0 ? (
                <Card className="grid gap-2">
                  <h3 className="font-semibold text-ink">By source</h3>
                  <ul className="grid gap-1 text-sm">
                    {a.sources.map((s) => (
                      <li key={s.source} className="flex justify-between gap-3">
                        <span>{s.source}</span>
                        <span className="tabular-nums text-ink-soft">{s.total} events</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}

              {a.trends.length > 0 ? (
                <Card className="grid gap-2">
                  <h3 className="font-semibold text-ink">Daily events (UTC)</h3>
                  <ul className="grid gap-1 text-sm">
                    {a.trends.map((d) => (
                      <li key={d.date} className="flex justify-between gap-3">
                        <span>{d.date}</span>
                        <span className="tabular-nums text-ink-soft">{d.total}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </>
          )}

          {a.plannedTrafficSources.length > 0 ? (
            <Card className="grid gap-2">
              <h3 className="font-semibold text-ink">Planned traffic sources</h3>
              <p className="text-sm text-ink-soft">{a.plannedTrafficSources.join(", ")}</p>
            </Card>
          ) : null}
        </>
      ) : null}

      <Card className="grid gap-4" data-testid="record-event">
        <div>
          <h3 className="font-semibold text-ink">Record an internal event</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Manually log something that happened (for example, a conversion you saw in your
            affiliate dashboard). It is stored only in Campaign Studio.
          </p>
        </div>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="grid gap-3 md:grid-cols-3">
          <Select
            label="Event type"
            data-testid="event-type"
            value={eventType}
            options={EVENT_TYPES.map((t) => ({ value: t, label: labelize(t) }))}
            onChange={(e) => setEventType(e.target.value as CampaignEventType)}
          />
          <Input
            label="Source (optional)"
            value={source}
            placeholder="e.g. YouTube"
            onChange={(e) => setSource(e.target.value)}
          />
          {eventType === "CONVERSION" ? (
            <Input
              label="Value (optional)"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          ) : null}
        </div>
        <div>
          <Button
            variant="secondary"
            data-testid="event-submit"
            loading={record.isPending}
            onClick={() => record.mutate()}
          >
            Record event
          </Button>
        </div>
      </Card>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="eyebrow">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</p>
    </Card>
  );
}

function ActivityPanel({ campaignId }: { campaignId: string }) {
  const [page, setPage] = useState(1);
  const activity = useQuery({
    queryKey: ["campaigns", "activity", campaignId, page],
    queryFn: () => campaignsApi.listCampaignActivity(campaignId, { page, pageSize: 15 }),
  });
  return (
    <Card className="grid gap-4" data-testid="campaign-activity">
      <h3 className="font-semibold text-ink">Activity history</h3>
      {activity.isLoading ? <p className="text-sm text-ink-soft">Loading activity…</p> : null}
      {activity.isError ? <Alert tone="error">{errMessage(activity.error)}</Alert> : null}
      {activity.data && activity.data.items.length === 0 ? (
        <p className="text-sm text-ink-soft">No activity yet.</p>
      ) : null}
      <ul className="grid gap-2">
        {activity.data?.items.map((item) => (
          <li
            key={item.id}
            data-testid="activity-item"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm"
          >
            <span>{item.summary}</span>
            <span className="text-xs text-ink-soft">{formatDateTime(item.createdAt)}</span>
          </li>
        ))}
      </ul>
      {activity.data ? (
        <Pagination
          page={activity.data.page}
          totalPages={activity.data.totalPages}
          total={activity.data.total}
          onPage={setPage}
        />
      ) : null}
    </Card>
  );
}
