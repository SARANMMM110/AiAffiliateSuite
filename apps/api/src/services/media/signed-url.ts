import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

type SignedMediaPayload = {
  assetId: string;
  exp: number;
};

function secret() {
  return env().SESSION_SECRET;
}

export function createSignedMediaToken(
  assetId: string,
  ttlSeconds = 900,
): string {
  const payload: SignedMediaPayload = {
    assetId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySignedMediaToken(token: string): SignedMediaPayload {
  const [body, sig] = token.split(".");
  if (!body || !sig) throw new Error("Invalid media token");
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Invalid media token signature");
  }
  const payload = JSON.parse(
    Buffer.from(body, "base64url").toString("utf8"),
  ) as SignedMediaPayload;
  if (!payload.assetId || !payload.exp) throw new Error("Invalid media token payload");
  if (payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Media token expired");
  }
  return payload;
}

export function absoluteSignedMediaUrl(assetId: string, ttlSeconds = 900): string {
  const token = createSignedMediaToken(assetId, ttlSeconds);
  return `${env().API_URL.replace(/\/$/, "")}/api/public/media/${token}`;
}
