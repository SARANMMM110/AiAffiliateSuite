import type {
  BonusDeliveryType,
  BonusStatus,
  BonusType,
  CreateBonusBundleInput,
  CreateBonusInput,
  GenerateBonusCoverInput,
  UpdateBonusBundleInput,
  UpdateBonusInput,
} from "@aas/shared";
import { apiRequest, apiRequestPaged, buildQuery, type Paged } from "./api";

export type BonusSummary = {
  id: string;
  name: string;
  shortDescription: string | null;
  category: string | null;
  coverImageUrl: string | null;
  bonusValue: number | null;
  originalValue: number | null;
  bonusType: BonusType;
  deliveryType: BonusDeliveryType;
  status: BonusStatus;
  slug: string | null;
  resourceCount: number;
  campaignCount: number;
  createdAt: string;
  updatedAt: string;
};

export type BonusResource = {
  id: string;
  bonusId: string;
  title: string;
  description: string | null;
  resourceType: string | null;
  fileUrl: string | null;
  fileAssetId: string | null;
  externalUrl: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type BonusCampaignRef = { id: string; name: string; status: string };

export type BonusDetail = {
  id: string;
  userId: string;
  name: string;
  shortDescription: string | null;
  detailedDescription: string | null;
  category: string | null;
  coverImageUrl: string | null;
  coverAssetId: string | null;
  bonusValue: number | null;
  originalValue: number | null;
  bonusType: BonusType;
  deliveryType: BonusDeliveryType;
  benefits: string[];
  targetAudience: string | null;
  instructions: string | null;
  callToAction: string | null;
  status: BonusStatus;
  slug: string | null;
  externalUrl: string | null;
  resources: BonusResource[];
  campaigns: BonusCampaignRef[];
  bundleIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type BonusStats = {
  total: number;
  published: number;
  draft: number;
  archived: number;
  attachedToCampaigns: number;
};

export type BonusListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: BonusStatus | "";
  bonusType?: BonusType | "";
  sort?: "updatedAt" | "createdAt" | "name" | "bonusValue";
  order?: "asc" | "desc";
  campaignId?: string;
};

export type BonusBundleItem = {
  id: string;
  bonusId: string;
  sortOrder: number;
  bonus: {
    id: string;
    name: string;
    shortDescription: string | null;
    coverImageUrl: string | null;
    bonusValue: number | null;
    bonusType: BonusType;
    status: BonusStatus;
  };
};

export type BonusBundle = {
  id: string;
  name: string;
  description: string | null;
  status: BonusStatus;
  displayedValue: number | null;
  valueBreakdown: { sumOfBonusValues: number; displayedValue: number | null };
  bonusCount: number;
  items: BonusBundleItem[];
  createdAt: string;
  updatedAt: string;
};

const base = "/api/bonuses";

/* --------------------------------- Bonuses -------------------------------- */

export function listBonuses(query: BonusListQuery = {}): Promise<Paged<BonusSummary>> {
  return apiRequestPaged<BonusSummary>(`${base}${buildQuery({ ...query })}`);
}

export async function getBonusStats(): Promise<BonusStats> {
  return (await apiRequest<{ stats: BonusStats }>(`${base}/stats`)).stats;
}

export async function createBonus(
  input: Partial<CreateBonusInput> = {},
): Promise<BonusDetail> {
  return (
    await apiRequest<{ bonus: BonusDetail }>(base, { method: "POST", body: input })
  ).bonus;
}

export async function getBonus(id: string): Promise<BonusDetail> {
  return (await apiRequest<{ bonus: BonusDetail }>(`${base}/${id}`)).bonus;
}

export async function updateBonus(
  id: string,
  input: UpdateBonusInput,
): Promise<BonusDetail> {
  return (
    await apiRequest<{ bonus: BonusDetail }>(`${base}/${id}`, {
      method: "PATCH",
      body: input,
    })
  ).bonus;
}

export function deleteBonus(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(`${base}/${id}`, {
    method: "DELETE",
  });
}

async function bonusAction(id: string, action: string): Promise<BonusDetail> {
  return (
    await apiRequest<{ bonus: BonusDetail }>(`${base}/${id}/${action}`, {
      method: "POST",
      body: {},
    })
  ).bonus;
}

export const duplicateBonus = (id: string) => bonusAction(id, "duplicate");
export const publishBonus = (id: string) => bonusAction(id, "publish");
export const unpublishBonus = (id: string) => bonusAction(id, "unpublish");
export const archiveBonus = (id: string) => bonusAction(id, "archive");

export type GenerateBonusCoverResult = {
  bonus: BonusDetail;
  image: {
    assetId: string;
    url: string;
    mimeType: string;
    prompt: string;
    placeholder?: boolean;
  };
  creditCost: number;
  placeholder?: boolean;
};

export async function generateBonusCover(
  id: string,
  input: GenerateBonusCoverInput,
): Promise<GenerateBonusCoverResult> {
  return apiRequest<GenerateBonusCoverResult>(`${base}/${id}/generate-cover`, {
    method: "POST",
    body: input,
  });
}

export async function attachBonusCampaigns(
  id: string,
  campaignIds: string[],
): Promise<BonusDetail> {
  return (
    await apiRequest<{ bonus: BonusDetail }>(`${base}/${id}/campaigns`, {
      method: "POST",
      body: { campaignIds },
    })
  ).bonus;
}

export async function detachBonusCampaigns(
  id: string,
  campaignIds: string[],
): Promise<BonusDetail> {
  return (
    await apiRequest<{ bonus: BonusDetail }>(`${base}/${id}/campaigns/detach`, {
      method: "POST",
      body: { campaignIds },
    })
  ).bonus;
}

/* --------------------------------- Bundles -------------------------------- */

export async function listBundles(): Promise<BonusBundle[]> {
  return (await apiRequest<{ items: BonusBundle[] }>(`${base}/bundles`)).items;
}

export async function createBundle(
  input: Partial<CreateBonusBundleInput> = {},
): Promise<BonusBundle> {
  return (
    await apiRequest<{ bundle: BonusBundle }>(`${base}/bundles`, {
      method: "POST",
      body: input,
    })
  ).bundle;
}

export async function getBundle(id: string): Promise<BonusBundle> {
  return (await apiRequest<{ bundle: BonusBundle }>(`${base}/bundles/${id}`)).bundle;
}

export async function updateBundle(
  id: string,
  input: UpdateBonusBundleInput,
): Promise<BonusBundle> {
  return (
    await apiRequest<{ bundle: BonusBundle }>(`${base}/bundles/${id}`, {
      method: "PATCH",
      body: input,
    })
  ).bundle;
}

export function deleteBundle(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(`${base}/bundles/${id}`, {
    method: "DELETE",
  });
}

export async function setBundleBonuses(
  id: string,
  bonusIds: string[],
): Promise<BonusBundle> {
  return (
    await apiRequest<{ bundle: BonusBundle }>(`${base}/bundles/${id}/bonuses`, {
      method: "PUT",
      body: { bonusIds },
    })
  ).bundle;
}

export async function reorderBundle(
  id: string,
  bonusIds: string[],
): Promise<BonusBundle> {
  return (
    await apiRequest<{ bundle: BonusBundle }>(`${base}/bundles/${id}/reorder`, {
      method: "POST",
      body: { bonusIds },
    })
  ).bundle;
}

async function bundleAction(id: string, action: string): Promise<BonusBundle> {
  return (
    await apiRequest<{ bundle: BonusBundle }>(`${base}/bundles/${id}/${action}`, {
      method: "POST",
      body: {},
    })
  ).bundle;
}

export const publishBundle = (id: string) => bundleAction(id, "publish");
export const unpublishBundle = (id: string) => bundleAction(id, "unpublish");
export const archiveBundle = (id: string) => bundleAction(id, "archive");
