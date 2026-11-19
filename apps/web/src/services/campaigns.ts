import type {
  AttachCampaignAssetInput,
  CampaignAssetKind,
  CampaignEventType,
  CampaignStatus,
  CreateCampaignInput,
  RecordCampaignEventInput,
  UpdateCampaignInput,
} from "@aas/shared";
import { apiRequest, apiRequestPaged, buildQuery, type Paged } from "./api";

export type Campaign = {
  id: string;
  projectId: string | null;
  name: string;
  description: string | null;
  objective: string | null;
  campaignType: string | null;
  targetAudience: string | null;
  marketNiche: string | null;
  status: CampaignStatus;
  startDate: string | null;
  endDate: string | null;
  productName: string | null;
  productDescription: string | null;
  vendorName: string | null;
  affiliateUrl: string | null;
  trackingUrl: string | null;
  productPrice: string | null;
  commissionInfo: string | null;
  offerDetails: string | null;
  promotionalNotes: string | null;
  coreAngle: string | null;
  mainBenefit: string | null;
  usp: string | null;
  primaryMessage: string | null;
  callToAction: string | null;
  trafficSources: string[];
  promotionalStrategy: string | null;
  notes: string | null;
  assetCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type CampaignAsset = {
  id: string;
  campaignId: string;
  kind: CampaignAssetKind;
  resourceId: string;
  label: string | null;
  sortOrder: number;
  resourceAvailable: boolean;
  resourceTitle: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReadinessCheck = {
  key: string;
  label: string;
  severity: "required" | "recommended" | "optional";
  passed: boolean;
  message: string;
};

export type CampaignReadiness = {
  campaignId: string;
  status: CampaignStatus;
  canActivate: boolean;
  ready: boolean;
  missingRequired: string[];
  missingRecommended: string[];
  missingOptional: string[];
  checks: ReadinessCheck[];
  evaluatedAt: string;
};

export type CampaignAnalytics = {
  campaignId: string;
  range: { from: string | null; to: string | null };
  totalEvents: number;
  counts: Record<CampaignEventType, number>;
  trends: Array<{ date: string; total: number; byType: Record<string, number> }>;
  sources: Array<{ source: string; total: number; byType: Record<string, number> }>;
  plannedTrafficSources: string[];
  conversions: {
    count: number;
    value: number | null;
    conversionRate: number | null;
    conversionRateFormula: string;
  };
  tracking: {
    dataSource: "internal_events";
    externalAffiliateTrackingConnected: boolean;
    hasEvents: boolean;
    conversionRevenueAvailable: boolean;
    notes: string[];
  };
};

export type CampaignActivityItem = {
  id: string;
  action: string;
  summary: string;
  metadata: unknown;
  createdAt: string;
};

export type CampaignListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: CampaignStatus | "";
  sort?: "updatedAt" | "createdAt" | "name" | "startDate";
  order?: "asc" | "desc";
};

const base = "/api/campaigns";

export function listCampaigns(
  query: CampaignListQuery = {},
): Promise<Paged<Campaign>> {
  return apiRequestPaged<Campaign>(`${base}${buildQuery({ ...query })}`);
}

export async function createCampaign(
  input: Partial<CreateCampaignInput> = {},
): Promise<Campaign> {
  return (
    await apiRequest<{ campaign: Campaign }>(base, { method: "POST", body: input })
  ).campaign;
}

export async function getCampaign(id: string): Promise<Campaign> {
  return (await apiRequest<{ campaign: Campaign }>(`${base}/${id}`)).campaign;
}

export async function updateCampaign(
  id: string,
  input: UpdateCampaignInput,
): Promise<Campaign> {
  return (
    await apiRequest<{ campaign: Campaign }>(`${base}/${id}`, {
      method: "PATCH",
      body: input,
    })
  ).campaign;
}

export function deleteCampaign(id: string) {
  return apiRequest<{ deleted: boolean; id: string }>(`${base}/${id}`, {
    method: "DELETE",
  });
}

export async function duplicateCampaign(id: string): Promise<Campaign> {
  return (
    await apiRequest<{ campaign: Campaign }>(`${base}/${id}/duplicate`, {
      method: "POST",
      body: {},
    })
  ).campaign;
}

export function changeCampaignStatus(id: string, status: CampaignStatus) {
  return apiRequest<{ campaign: Campaign; readiness: CampaignReadiness | null }>(
    `${base}/${id}/status`,
    { method: "POST", body: { status } },
  );
}

export async function getCampaignReadiness(id: string): Promise<CampaignReadiness> {
  return (
    await apiRequest<{ readiness: CampaignReadiness }>(`${base}/${id}/readiness`)
  ).readiness;
}

export async function listCampaignAssets(id: string): Promise<CampaignAsset[]> {
  return (await apiRequest<{ assets: CampaignAsset[] }>(`${base}/${id}/assets`)).assets;
}

export async function attachCampaignAsset(
  id: string,
  input: AttachCampaignAssetInput,
): Promise<CampaignAsset> {
  return (
    await apiRequest<{ asset: CampaignAsset }>(`${base}/${id}/assets`, {
      method: "POST",
      body: input,
    })
  ).asset;
}

export function detachCampaignAsset(id: string, campaignAssetId: string) {
  return apiRequest<{ detached: boolean; id: string }>(
    `${base}/${id}/assets/${campaignAssetId}`,
    { method: "DELETE" },
  );
}

export function recordCampaignEvent(id: string, input: RecordCampaignEventInput) {
  return apiRequest<{ event: { id: string; eventType: CampaignEventType } }>(
    `${base}/${id}/events`,
    { method: "POST", body: input },
  );
}

export async function getCampaignAnalytics(
  id: string,
  range: { from?: string; to?: string } = {},
): Promise<CampaignAnalytics> {
  return (
    await apiRequest<{ analytics: CampaignAnalytics }>(
      `${base}/${id}/analytics${buildQuery(range)}`,
    )
  ).analytics;
}

export function listCampaignActivity(
  id: string,
  query: { page?: number; pageSize?: number } = {},
): Promise<Paged<CampaignActivityItem>> {
  return apiRequestPaged<CampaignActivityItem>(
    `${base}/${id}/activity${buildQuery(query)}`,
  );
}
