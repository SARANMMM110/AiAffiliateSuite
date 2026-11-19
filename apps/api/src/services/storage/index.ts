import path from "node:path";
import { env } from "../../config/env.js";
import { LocalStorageProvider } from "./local.provider.js";
import { S3StorageProvider } from "./s3.provider.js";
import type { StorageProvider } from "./types.js";

export type { StorageProvider } from "./types.js";

export function createStorageProvider(): StorageProvider {
  const cfg = env();
  if (cfg.STORAGE_PROVIDER === "s3") {
    return new S3StorageProvider({
      endpoint: cfg.S3_ENDPOINT,
      region: cfg.S3_REGION,
      bucket: cfg.S3_BUCKET,
      accessKeyId: cfg.S3_ACCESS_KEY_ID,
      secretAccessKey: cfg.S3_SECRET_ACCESS_KEY,
      forcePathStyle: cfg.S3_FORCE_PATH_STYLE,
    });
  }

  const root = path.resolve(cfg.STORAGE_LOCAL_ROOT);
  return new LocalStorageProvider(root);
}

/** Basic upload policy helpers for future modules. */
export const UPLOAD_LIMITS = {
  maxBytes: 25 * 1024 * 1024,
  allowedMimeTypes: new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
    "audio/mpeg",
    "audio/wav",
    "audio/wave",
    "audio/x-wav",
    "audio/webm",
    "audio/ogg",
    "video/mp4",
    "application/pdf",
  ]),
};

export function assertUploadAllowed(mimeType: string, byteSize: number): void {
  if (byteSize <= 0 || byteSize > UPLOAD_LIMITS.maxBytes) {
    throw new Error("File size is not allowed");
  }
  if (!UPLOAD_LIMITS.allowedMimeTypes.has(mimeType)) {
    throw new Error("MIME type is not allowed");
  }
}
