import type {
  CreateThumbnailInput,
  ThumbnailAiGenerateInput,
  ThumbnailDesign,
  ThumbnailStatus,
  UpdateThumbnailInput,
} from "@aas/shared";
import { apiRequest, apiRequestPaged, buildQuery, type Paged } from "./api";
import { postFormData } from "./uploads";

export type ThumbnailSummary = {
  id: string;
  name: string;
  status: ThumbnailStatus;
  width: number;
  height: number;
  preset: string;
  templateKey: string | null;
  previewUrl: string | null;
  exportUrl: string | null;
  exportFormat: string | null;
  assetId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type ThumbnailDetail = ThumbnailSummary & { design: ThumbnailDesign };

export type ThumbnailPresetInfo = {
  key: string;
  width: number;
  height: number;
  label: string;
};

export type ThumbnailTemplate = {
  id: string;
  key: string;
  name: string;
  category: string;
  width: number;
  height: number;
  design: ThumbnailDesign;
  previewUrl: string | null;
  isSystem: boolean;
};

export type ThumbnailListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: ThumbnailStatus | "";
  sort?: "updatedAt" | "createdAt" | "name";
  order?: "asc" | "desc";
  campaignId?: string;
};

export type ThumbnailAiResult =
  | {
      mode: "headlines";
      headlines: string[];
      creditCost: number;
      refunded: number;
      balance: number | null;
      providerKey: string;
    }
  | {
      mode: "background" | "concept" | "variations";
      images: Array<{
        assetId: string;
        url: string;
        mimeType: string;
        prompt: string;
        placeholder?: boolean;
      }>;
      partial: boolean;
      placeholder?: boolean;
      creditCost: number;
      refunded: number;
      balance: number | null;
      providerKey: string;
    };

export type ThumbnailExportResult = {
  thumbnail: ThumbnailDetail;
  asset: {
    id: string;
    mimeType: string;
    byteSize: number;
    url: string;
    width: number;
    height: number;
  };
};

const base = "/api/thumbnails";

export async function listPresets(): Promise<ThumbnailPresetInfo[]> {
  return (await apiRequest<{ items: ThumbnailPresetInfo[] }>(`${base}/presets`)).items;
}

export async function listTemplates(category?: string): Promise<ThumbnailTemplate[]> {
  return (
    await apiRequest<{ items: ThumbnailTemplate[] }>(
      `${base}/templates${buildQuery({ category })}`,
    )
  ).items;
}

export function listThumbnails(
  query: ThumbnailListQuery = {},
): Promise<Paged<ThumbnailSummary>> {
  return apiRequestPaged<ThumbnailSummary>(`${base}${buildQuery({ ...query })}`);
}

export async function createThumbnail(
  input: Partial<CreateThumbnailInput> = {},
): Promise<ThumbnailDetail> {
  return (
    await apiRequest<{ thumbnail: ThumbnailDetail }>(base, {
      method: "POST",
      body: input,
    })
  ).thumbnail;
}

export async function getThumbnail(id: string): Promise<ThumbnailDetail> {
  return (await apiRequest<{ thumbnail: ThumbnailDetail }>(`${base}/${id}`)).thumbnail;
}

export async function updateThumbnail(
  id: string,
  input: UpdateThumbnailInput,
): Promise<ThumbnailDetail> {
  return (
    await apiRequest<{ thumbnail: ThumbnailDetail }>(`${base}/${id}`, {
      method: "PATCH",
      body: input,
    })
  ).thumbnail;
}

export function deleteThumbnail(id: string) {
  return apiRequest<{ deleted: boolean }>(`${base}/${id}`, { method: "DELETE" });
}

export async function duplicateThumbnail(id: string): Promise<ThumbnailDetail> {
  return (
    await apiRequest<{ thumbnail: ThumbnailDetail }>(`${base}/${id}/duplicate`, {
      method: "POST",
      body: {},
    })
  ).thumbnail;
}

/** Calls the backend only — providers are never contacted from the browser. */
export function generateThumbnailAi(
  id: string,
  input: Partial<ThumbnailAiGenerateInput> & {
    mode?: ThumbnailAiGenerateInput["mode"];
  },
) {
  return apiRequest<ThumbnailAiResult>(`${base}/${id}/ai`, {
    method: "POST",
    body: input,
  });
}

/**
 * Upload a client-rendered PNG/JPEG. Multipart POST with the session cookie and
 * CSRF header (`X-CSRF-Token` from the `aas_csrf` cookie).
 */
export function exportThumbnailFile(
  id: string,
  file: Blob,
  meta: { format: "png" | "jpeg"; width: number; height: number },
): Promise<ThumbnailExportResult> {
  const form = new FormData();
  const ext = meta.format === "png" ? "png" : "jpg";
  form.append("file", file, `thumbnail.${ext}`);
  form.append("format", meta.format);
  form.append("width", String(meta.width));
  form.append("height", String(meta.height));
  return postFormData<ThumbnailExportResult>(`${base}/${id}/export`, form);
}
