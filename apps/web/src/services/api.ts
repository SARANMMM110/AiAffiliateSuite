import type { ApiResponse } from "@aas/shared";
import { readCookie } from "@/lib/cookies";

export const API_BASE = import.meta.env.VITE_API_URL ?? "";

/** Prefix app-relative `/api/...` asset paths with the configured API origin. */
export function resolveApiUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (url.startsWith("/api/")) return `${API_BASE}${url}`;
  return url;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
};

async function refreshCsrfCookie(): Promise<string | undefined> {
  await fetch(`${API_BASE}/api/auth/me`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
  }).catch(() => undefined);
  return readCookie("aas_csrf");
}

async function ensureCsrfCookie(): Promise<string | undefined> {
  const existing = readCookie("aas_csrf");
  if (existing) return existing;
  // Session may still be valid while the readable CSRF cookie was lost.
  return refreshCsrfCookie();
}

async function requestEnvelope<T>(
  path: string,
  options: RequestOptions = {},
  retried = false,
): Promise<{ data: T; meta: Record<string, unknown> | undefined }> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (method !== "GET" && method !== "HEAD") {
    // Always read the latest cookie immediately before send.
    const csrf = (await ensureCsrfCookie()) ?? readCookie("aas_csrf");
    if (csrf) {
      headers["X-CSRF-Token"] = csrf;
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });

  const raw = await response.text();
  let payload: ApiResponse<T>;
  try {
    payload = JSON.parse(raw) as ApiResponse<T>;
  } catch {
    const looksLikeProxyDown =
      response.status === 500 ||
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504 ||
      !raw ||
      /ECONNREFUSED|proxy error|Cannot GET|Cannot POST|<html/i.test(raw);
    throw new ApiClientError(
      response.status || 502,
      "INVALID_RESPONSE",
      looksLikeProxyDown
        ? "API is unavailable. Make sure MySQL is running, then restart `npm run dev`."
        : "Server returned a non-JSON response",
    );
  }

  if (!payload.success) {
    const code = payload.error.code;
    const message = payload.error.message;
    const isCsrf =
      response.status === 403 &&
      (code === "FORBIDDEN" || /csrf/i.test(message ?? ""));

    // One retry after refreshing CSRF — covers cookie rotation races.
    if (!retried && method !== "GET" && method !== "HEAD" && isCsrf) {
      await refreshCsrfCookie();
      return requestEnvelope<T>(path, options, true);
    }

    throw new ApiClientError(
      response.status,
      code,
      message,
      payload.error.details,
    );
  }

  return { data: payload.data, meta: payload.meta };
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  return (await requestEnvelope<T>(path, options)).data;
}

/** Paginated list envelope: `{ items }` in data, pagination fields in `meta`. */
export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export async function apiRequestPaged<T>(
  path: string,
  options: RequestOptions = {},
): Promise<Paged<T>> {
  const { data, meta } = await requestEnvelope<{ items: T[] }>(path, options);
  const items = data.items ?? [];
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" ? v : fallback;
  return {
    items,
    page: num(meta?.page, 1),
    pageSize: num(meta?.pageSize, items.length),
    total: num(meta?.total, items.length),
    totalPages: num(meta?.totalPages, 1),
  };
}

/** Build a query string, skipping undefined / null / empty values. */
export function buildQuery(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const out = search.toString();
  return out ? `?${out}` : "";
}
