import type { ApiResponse } from "@aas/shared";
import { readCookie } from "@/lib/cookies";
import { API_BASE, ApiClientError } from "./api";

export type UploadedAsset = {
  id: string;
  storageKey: string;
  mimeType: string;
  byteSize: number;
  url: string;
};

/** Multipart POST helper (browser sets the multipart boundary itself). */
export async function postFormData<T>(path: string, form: FormData): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const csrf = readCookie("aas_csrf");
  if (csrf) headers["X-CSRF-Token"] = csrf;

  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    credentials: "include",
    headers,
    body: form,
  });
  const payload = (await response.json()) as ApiResponse<T>;
  if (!payload.success) {
    throw new ApiClientError(
      response.status,
      payload.error.code,
      payload.error.message,
      payload.error.details,
    );
  }
  return payload.data;
}

export async function uploadFile(file: File): Promise<UploadedAsset> {
  const form = new FormData();
  form.append("file", file);
  const data = await postFormData<{ asset: UploadedAsset }>("/api/uploads", form);
  return data.asset;
}
