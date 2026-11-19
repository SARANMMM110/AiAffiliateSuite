/**
 * Creatomate (and similar cloud renderers) must fetch scene assets over the public internet.
 * Localhost / private hosts are never suitable for that path.
 */
export function describeApiUrlReachability(apiUrl: string): {
  ok: boolean;
  reason?: string;
} {
  let url: URL;
  try {
    url = new URL(apiUrl);
  } catch {
    return { ok: false, reason: "API_URL is not a valid URL" };
  }

  if (url.protocol !== "https:") {
    return {
      ok: false,
      reason: `API_URL must use HTTPS for Creatomate (got ${url.protocol.replace(":", "")})`,
    };
  }

  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return {
      ok: false,
      reason: `API_URL host "${host}" is not reachable by Creatomate`,
    };
  }

  // Common private IPv4 ranges
  const ipv4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a === 169
    ) {
      return {
        ok: false,
        reason: `API_URL host "${host}" is a private/link-local address`,
      };
    }
  }

  return { ok: true };
}

export function assertCreatomateApiUrl(apiUrl: string): void {
  const result = describeApiUrlReachability(apiUrl);
  if (!result.ok) {
    throw new Error(
      `${result.reason}. Expose a public HTTPS API_URL (or use S3 signed URLs) before VIDEO_RENDERER=creatomate.`,
    );
  }
}
