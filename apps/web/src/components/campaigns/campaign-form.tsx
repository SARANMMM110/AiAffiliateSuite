import { useState } from "react";
import type { UpdateCampaignInput } from "@aas/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { dateInputToIso, isoToDateInput, nullIfBlank } from "@/lib/format";
import type { Campaign } from "@/services/campaigns";

export type CampaignFormState = {
  name: string;
  description: string;
  objective: string;
  campaignType: string;
  targetAudience: string;
  marketNiche: string;
  startDate: string;
  endDate: string;
  productName: string;
  productDescription: string;
  vendorName: string;
  affiliateUrl: string;
  trackingUrl: string;
  productPrice: string;
  commissionInfo: string;
  offerDetails: string;
  promotionalNotes: string;
  coreAngle: string;
  mainBenefit: string;
  usp: string;
  primaryMessage: string;
  callToAction: string;
  trafficSources: string[];
  promotionalStrategy: string;
  notes: string;
};

export const emptyCampaignForm: CampaignFormState = {
  name: "",
  description: "",
  objective: "",
  campaignType: "",
  targetAudience: "",
  marketNiche: "",
  startDate: "",
  endDate: "",
  productName: "",
  productDescription: "",
  vendorName: "",
  affiliateUrl: "",
  trackingUrl: "",
  productPrice: "",
  commissionInfo: "",
  offerDetails: "",
  promotionalNotes: "",
  coreAngle: "",
  mainBenefit: "",
  usp: "",
  primaryMessage: "",
  callToAction: "",
  trafficSources: [],
  promotionalStrategy: "",
  notes: "",
};

export function campaignToForm(c: Campaign): CampaignFormState {
  return {
    name: c.name,
    description: c.description ?? "",
    objective: c.objective ?? "",
    campaignType: c.campaignType ?? "",
    targetAudience: c.targetAudience ?? "",
    marketNiche: c.marketNiche ?? "",
    startDate: isoToDateInput(c.startDate),
    endDate: isoToDateInput(c.endDate),
    productName: c.productName ?? "",
    productDescription: c.productDescription ?? "",
    vendorName: c.vendorName ?? "",
    affiliateUrl: c.affiliateUrl ?? "",
    trackingUrl: c.trackingUrl ?? "",
    productPrice: c.productPrice ?? "",
    commissionInfo: c.commissionInfo ?? "",
    offerDetails: c.offerDetails ?? "",
    promotionalNotes: c.promotionalNotes ?? "",
    coreAngle: c.coreAngle ?? "",
    mainBenefit: c.mainBenefit ?? "",
    usp: c.usp ?? "",
    primaryMessage: c.primaryMessage ?? "",
    callToAction: c.callToAction ?? "",
    trafficSources: c.trafficSources,
    promotionalStrategy: c.promotionalStrategy ?? "",
    notes: c.notes ?? "",
  };
}

export function formToPayload(f: CampaignFormState): UpdateCampaignInput {
  return {
    name: f.name.trim(),
    description: nullIfBlank(f.description),
    objective: nullIfBlank(f.objective),
    campaignType: nullIfBlank(f.campaignType),
    targetAudience: nullIfBlank(f.targetAudience),
    marketNiche: nullIfBlank(f.marketNiche),
    startDate: dateInputToIso(f.startDate),
    endDate: dateInputToIso(f.endDate),
    productName: nullIfBlank(f.productName),
    productDescription: nullIfBlank(f.productDescription),
    vendorName: nullIfBlank(f.vendorName),
    affiliateUrl: nullIfBlank(f.affiliateUrl),
    trackingUrl: nullIfBlank(f.trackingUrl),
    productPrice: nullIfBlank(f.productPrice),
    commissionInfo: nullIfBlank(f.commissionInfo),
    offerDetails: nullIfBlank(f.offerDetails),
    promotionalNotes: nullIfBlank(f.promotionalNotes),
    coreAngle: nullIfBlank(f.coreAngle),
    mainBenefit: nullIfBlank(f.mainBenefit),
    usp: nullIfBlank(f.usp),
    primaryMessage: nullIfBlank(f.primaryMessage),
    callToAction: nullIfBlank(f.callToAction),
    trafficSources: f.trafficSources.map((s) => s.trim()).filter(Boolean),
    promotionalStrategy: nullIfBlank(f.promotionalStrategy),
    notes: nullIfBlank(f.notes),
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateCampaignForm(f: CampaignFormState): string | null {
  if (!f.name.trim()) return "Campaign name is required.";
  for (const [label, value] of [
    ["Affiliate URL", f.affiliateUrl],
    ["Tracking URL", f.trackingUrl],
  ] as const) {
    if (value.trim() && !isHttpUrl(value.trim())) {
      return `${label} must be a valid http(s) URL.`;
    }
  }
  if (f.startDate && f.endDate && f.endDate < f.startDate) {
    return "End date must not be before the start date.";
  }
  return null;
}

type SectionProps = {
  form: CampaignFormState;
  update: <K extends keyof CampaignFormState>(key: K, value: CampaignFormState[K]) => void;
};

export function InfoFields({ form, update }: SectionProps) {
  return (
    <div className="grid gap-4" data-testid="campaign-fields-info">
      <Input
        label="Campaign name"
        data-testid="campaign-name"
        value={form.name}
        onChange={(e) => update("name", e.target.value)}
      />
      <Textarea
        label="Description"
        rows={3}
        value={form.description}
        onChange={(e) => update("description", e.target.value)}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Objective"
          value={form.objective}
          placeholder="e.g. Grow email list, drive sales"
          onChange={(e) => update("objective", e.target.value)}
        />
        <Input
          label="Campaign type"
          value={form.campaignType}
          placeholder="e.g. Product launch, evergreen"
          onChange={(e) => update("campaignType", e.target.value)}
        />
        <Input
          label="Target audience"
          value={form.targetAudience}
          onChange={(e) => update("targetAudience", e.target.value)}
        />
        <Input
          label="Market / niche"
          value={form.marketNiche}
          onChange={(e) => update("marketNiche", e.target.value)}
        />
        <Input
          label="Start date"
          type="date"
          value={form.startDate}
          onChange={(e) => update("startDate", e.target.value)}
        />
        <Input
          label="End date"
          type="date"
          value={form.endDate}
          onChange={(e) => update("endDate", e.target.value)}
        />
      </div>
    </div>
  );
}

export function ProductFields({ form, update }: SectionProps) {
  return (
    <div className="grid gap-4" data-testid="campaign-fields-product">
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Product name"
          data-testid="campaign-product-name"
          value={form.productName}
          onChange={(e) => update("productName", e.target.value)}
        />
        <Input
          label="Vendor"
          value={form.vendorName}
          onChange={(e) => update("vendorName", e.target.value)}
        />
        <Input
          label="Affiliate URL"
          data-testid="campaign-affiliate-url"
          value={form.affiliateUrl}
          placeholder="https://"
          onChange={(e) => update("affiliateUrl", e.target.value)}
        />
        <Input
          label="Tracking URL"
          value={form.trackingUrl}
          placeholder="https://"
          onChange={(e) => update("trackingUrl", e.target.value)}
        />
        <Input
          label="Product price"
          value={form.productPrice}
          placeholder="e.g. $97 one-time"
          onChange={(e) => update("productPrice", e.target.value)}
        />
        <Input
          label="Commission info"
          value={form.commissionInfo}
          placeholder="e.g. 40% recurring"
          onChange={(e) => update("commissionInfo", e.target.value)}
        />
      </div>
      <Textarea
        label="Product description"
        rows={3}
        value={form.productDescription}
        onChange={(e) => update("productDescription", e.target.value)}
      />
      <Textarea
        label="Offer details"
        rows={3}
        value={form.offerDetails}
        onChange={(e) => update("offerDetails", e.target.value)}
      />
      <Textarea
        label="Promotional notes"
        rows={3}
        value={form.promotionalNotes}
        onChange={(e) => update("promotionalNotes", e.target.value)}
      />
    </div>
  );
}

export function StrategyFields({ form, update }: SectionProps) {
  const [source, setSource] = useState("");
  const addSource = () => {
    const s = source.trim();
    if (!s || form.trafficSources.includes(s)) return setSource("");
    update("trafficSources", [...form.trafficSources, s]);
    setSource("");
  };
  return (
    <div className="grid gap-4" data-testid="campaign-fields-strategy">
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Core angle"
          value={form.coreAngle}
          onChange={(e) => update("coreAngle", e.target.value)}
        />
        <Input
          label="Main benefit"
          value={form.mainBenefit}
          onChange={(e) => update("mainBenefit", e.target.value)}
        />
        <Input
          label="Unique selling point"
          value={form.usp}
          onChange={(e) => update("usp", e.target.value)}
        />
        <Input
          label="Call to action"
          value={form.callToAction}
          onChange={(e) => update("callToAction", e.target.value)}
        />
      </div>
      <Textarea
        label="Primary message"
        rows={2}
        value={form.primaryMessage}
        onChange={(e) => update("primaryMessage", e.target.value)}
      />

      <div className="grid gap-2">
        <span className="text-sm font-medium text-ink-soft">Planned traffic sources</span>
        <div className="flex flex-wrap gap-2">
          {form.trafficSources.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-sm text-accent-strong"
            >
              {s}
              <button
                type="button"
                aria-label={`Remove ${s}`}
                className="ml-1 text-accent-strong/70 hover:text-accent-strong"
                onClick={() =>
                  update(
                    "trafficSources",
                    form.trafficSources.filter((x) => x !== s),
                  )
                }
              >
                ×
              </button>
            </span>
          ))}
          {form.trafficSources.length === 0 ? (
            <span className="text-sm text-ink-soft">None added.</span>
          ) : null}
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              label="Add a traffic source"
              data-testid="campaign-traffic-input"
              value={source}
              placeholder="e.g. YouTube, Email, Pinterest"
              onChange={(e) => setSource(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSource();
                }
              }}
            />
          </div>
          <Button variant="secondary" onClick={addSource} disabled={!source.trim()}>
            Add
          </Button>
        </div>
      </div>

      <Textarea
        label="Promotional strategy"
        rows={4}
        value={form.promotionalStrategy}
        onChange={(e) => update("promotionalStrategy", e.target.value)}
      />
      <Textarea
        label="Notes"
        rows={3}
        value={form.notes}
        onChange={(e) => update("notes", e.target.value)}
      />
    </div>
  );
}
