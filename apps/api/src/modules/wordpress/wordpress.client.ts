import { badRequest } from "../../utils/errors.js";

export type WordpressCredentials = {
  siteUrl: string;
  username: string;
  appPassword: string;
};

export type WordpressPageResult = {
  id: number;
  link: string;
  status: string;
  slug: string;
};

function normalizeSiteUrl(raw: string): string {
  let url = raw.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    throw badRequest("Enter a valid WordPress site URL");
  }
}

function authHeader(username: string, appPassword: string): string {
  const token = Buffer.from(
    `${username}:${appPassword.replace(/\s+/g, "")}`,
    "utf8",
  ).toString("base64");
  return `Basic ${token}`;
}

async function wpFetch<T>(
  credentials: WordpressCredentials,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const base = normalizeSiteUrl(credentials.siteUrl);
  const url = `${base}/wp-json${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: authHeader(credentials.username, credentials.appPassword),
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    throw badRequest(
      err instanceof Error
        ? `Could not reach WordPress: ${err.message}`
        : "Could not reach WordPress",
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === "object" &&
      "message" in payload &&
      typeof (payload as { message: unknown }).message === "string"
        ? (payload as { message: string }).message
        : `WordPress returned ${response.status}`;
    throw badRequest(message, {
      status: response.status,
      path,
    });
  }

  return payload as T;
}

export function canonicalizeWordpressSiteUrl(siteUrl: string) {
  return normalizeSiteUrl(siteUrl);
}

export async function testWordpressConnection(
  credentials: WordpressCredentials,
) {
  const me = await wpFetch<{ id: number; name: string; slug: string }>(
    credentials,
    "/wp/v2/users/me?context=edit",
  );
  return {
    userId: me.id,
    name: me.name,
    slug: me.slug,
    siteUrl: normalizeSiteUrl(credentials.siteUrl),
  };
}

export async function createWordpressPage(
  credentials: WordpressCredentials,
  input: {
    title: string;
    content: string;
    slug?: string;
    status: "draft" | "publish";
  },
) {
  return wpFetch<WordpressPageResult>(credentials, "/wp/v2/pages", {
    method: "POST",
    body: JSON.stringify({
      title: input.title,
      content: input.content,
      status: input.status,
      slug: input.slug,
    }),
  });
}

export async function updateWordpressPage(
  credentials: WordpressCredentials,
  pageId: string | number,
  input: {
    title: string;
    content: string;
    slug?: string;
    status: "draft" | "publish";
  },
) {
  return wpFetch<WordpressPageResult>(
    credentials,
    `/wp/v2/pages/${encodeURIComponent(String(pageId))}`,
    {
      method: "POST",
      body: JSON.stringify({
        title: input.title,
        content: input.content,
        status: input.status,
        slug: input.slug,
      }),
    },
  );
}
