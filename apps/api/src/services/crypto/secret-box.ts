import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";

const PREFIX = "enc:v1:";

function keyFromSecret() {
  // Derive a stable 32-byte key from SESSION_SECRET without storing a second secret.
  return createHash("sha256").update(`aas-secret-box:${env().SESSION_SECRET}`).digest();
}

/** Encrypt a secret for DB storage. Empty/null values pass through. */
export function sealSecret(plain: string | null | undefined): string | null {
  if (plain == null) return null;
  const value = plain.trim();
  if (!value) return null;
  if (value.startsWith(PREFIX)) return value;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFromSecret(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

/** Decrypt a sealed secret. Plaintext legacy values are returned as-is. */
export function openSecret(stored: string | null | undefined): string | null {
  if (stored == null) return null;
  const value = stored.trim();
  if (!value) return null;
  if (!value.startsWith(PREFIX)) return value;

  const payload = value.slice(PREFIX.length);
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Corrupt sealed secret");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyFromSecret(),
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

export function isSealedSecret(stored: string | null | undefined) {
  return Boolean(stored?.startsWith(PREFIX));
}
