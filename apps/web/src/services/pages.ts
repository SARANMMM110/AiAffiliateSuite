import type { PageDetail, PageDocument, PageSummary } from "@aas/shared";
import { apiRequest } from "./api";

export async function listPages() {
  return apiRequest<{ items: PageSummary[] }>("/api/pages");
}

export async function createPage(input?: { title?: string }) {
  return apiRequest<{ page: PageDetail }>("/api/pages", {
    method: "POST",
    body: input ?? {},
  });
}

export async function getPage(id: string) {
  return apiRequest<{ page: PageDetail }>(`/api/pages/${id}`);
}

export async function updatePage(
  id: string,
  input: {
    title?: string;
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    document?: PageDocument;
    affiliateLink?: string | null;
  },
) {
  return apiRequest<{ page: PageDetail }>(`/api/pages/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deletePage(id: string) {
  return apiRequest<{ deleted: boolean }>(`/api/pages/${id}`, {
    method: "DELETE",
  });
}

export async function clonePage(id: string) {
  return apiRequest<{ page: PageDetail }>(`/api/pages/${id}/clone`, {
    method: "POST",
  });
}

export async function createInstantPage(input: {
  productUrl: string;
  affiliateLink: string;
  title?: string;
}) {
  return apiRequest<{
    page: PageDetail;
    creditCost: number;
    notes: string[];
  }>("/api/pages/instant", {
    method: "POST",
    body: input,
  });
}

export async function getPublicPage(publicId: string) {
  return apiRequest<{
    page: {
      title: string;
      publicId: string;
      document: PageDocument;
      publishedAt: string | null;
      status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
      preview?: boolean;
    };
  }>(`/api/public/pages/${publicId}`);
}

export async function downloadPageExport(id: string, filenameHint: string) {
  const response = await fetch(`/api/pages/${id}/export`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("Export failed");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenameHint}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
