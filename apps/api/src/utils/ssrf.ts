import net from "node:net";
import { lookup } from "node:dns/promises";
import { badRequest } from "./errors.js";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateIp(ip: string): boolean {
  if (ip === "::1") return true;
  if (ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd")) {
    return true;
  }
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b != null && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b != null && b >= 64 && b <= 127) return true;
  return false;
}

/**
 * Validate an outbound URL for product fetch / analysis.
 * Blocks non-http(s), credentials-in-URL, localhost, and private IPs after DNS.
 */
export async function assertSafePublicHttpUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw badRequest("Invalid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw badRequest("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw badRequest("URLs with credentials are not allowed");
  }
  if (BLOCKED_HOSTNAMES.has(url.hostname.toLowerCase())) {
    throw badRequest("Private or local hosts are not allowed");
  }
  if (net.isIP(url.hostname) && isPrivateIp(url.hostname)) {
    throw badRequest("Private IP addresses are not allowed");
  }

  try {
    const records = await lookup(url.hostname, { all: true });
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        throw badRequest("URL resolves to a private network address");
      }
    }
  } catch (err) {
    if (err && typeof err === "object" && "statusCode" in err) throw err;
    throw badRequest("Unable to resolve host for URL");
  }

  return url;
}
