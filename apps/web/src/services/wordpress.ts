import type {
  ConnectWordpressSiteInput,
  PublishToWordpressInput,
  UpdateWordpressSiteInput,
  WordpressDeployResult,
  WordpressSiteSummary,
} from "@aas/shared";
import { apiRequest } from "./api";

export async function listWordpressSites() {
  return apiRequest<{ items: WordpressSiteSummary[] }>("/api/wordpress/sites");
}

export async function connectWordpressSite(input: ConnectWordpressSiteInput) {
  return apiRequest<{ site: WordpressSiteSummary }>("/api/wordpress/sites", {
    method: "POST",
    body: input,
  });
}

export async function updateWordpressSite(
  siteId: string,
  input: UpdateWordpressSiteInput,
) {
  return apiRequest<{ site: WordpressSiteSummary }>(
    `/api/wordpress/sites/${siteId}`,
    {
      method: "PATCH",
      body: input,
    },
  );
}

export async function deleteWordpressSite(siteId: string) {
  return apiRequest<{ deleted: boolean }>(`/api/wordpress/sites/${siteId}`, {
    method: "DELETE",
  });
}

export async function testWordpressSite(siteId: string) {
  return apiRequest<{
    site: WordpressSiteSummary;
    connection: { userId: number; name: string; slug: string; siteUrl: string };
  }>(`/api/wordpress/sites/${siteId}/test`, {
    method: "POST",
  });
}

export async function publishPageToWordpress(
  pageId: string,
  input: PublishToWordpressInput,
) {
  return apiRequest<{ deploy: WordpressDeployResult }>(
    `/api/wordpress/pages/${pageId}/publish`,
    {
      method: "POST",
      body: input,
    },
  );
}
