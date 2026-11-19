import { env } from "../../config/env.js";
import {
  assertUploadAllowed,
  UPLOAD_LIMITS,
} from "../storage/index.js";
import { assertSafePublicHttpUrl } from "../../utils/ssrf.js";
import { AIProviderError, type ImageGenerationProvider } from "./types.js";

function scrub(message: string): string {
  let out = message
    .replace(/Key\s+\S+/gi, "Key [redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/[a-f0-9]{32,}/gi, "[redacted]");
  try {
    const key = env().FAL_KEY?.trim();
    if (key && key.length >= 8) {
      out = out.split(key).join("[redacted]");
    }
  } catch {
    // env may be unavailable during early failures
  }
  return out;
}

function normalizeMime(raw: string | null | undefined): string {
  return (raw ?? "image/png").toLowerCase().split(";")[0]?.trim() || "image/png";
}

/**
 * Download a fal-hosted image URL after SSRF checks.
 * Enforces the same MIME/size policy as user uploads.
 */
export async function downloadFalImage(
  url: string,
  signal: AbortSignal,
  preferredMime?: string | null,
) {
  try {
    await assertSafePublicHttpUrl(url);
  } catch {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "fal image URL failed public-URL safety checks",
    );
  }

  const img = await fetch(url, { signal });
  if (!img.ok) {
    throw new AIProviderError("PROVIDER_ERROR", "Failed to download fal image");
  }
  const bytes = Buffer.from(await img.arrayBuffer());
  if (bytes.byteLength < 32) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "fal image download returned an empty payload",
    );
  }
  if (bytes.byteLength > UPLOAD_LIMITS.maxBytes) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "fal image exceeds maximum allowed size",
    );
  }

  const mimeType = normalizeMime(
    preferredMime || img.headers.get("content-type"),
  );
  try {
    assertUploadAllowed(mimeType, bytes.byteLength);
  } catch {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      `fal image MIME/size not allowed (${mimeType}, ${bytes.byteLength} bytes)`,
    );
  }

  return { bytes, mimeType };
}

/**
 * fal.ai image adapter.
 * Prefers synchronous `fal.run`; falls back to queue submit + status polling.
 */
export function createFalImageProvider(): ImageGenerationProvider {
  return {
    key: "fal",
    displayName: "fal.ai Image",
    capabilities: ["IMAGE"],
    isConfigured: () => Boolean(env().FAL_KEY?.trim()),
    async generateImage(request) {
      const key = env().FAL_KEY?.trim();
      if (!key) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "FAL_KEY is not configured. Set it server-side and AI_DEFAULT_IMAGE_PROVIDER=fal.",
        );
      }
      if (!request.prompt.trim()) {
        throw new AIProviderError("VALIDATION_ERROR", "Prompt is required");
      }

      const model = env().FAL_IMAGE_MODEL;
      const body = {
        prompt: request.prompt,
        image_size:
          request.width && request.height
            ? { width: request.width, height: request.height }
            : "landscape_16_9",
        num_images: 1,
      };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 120_000);
      try {
        const syncRes = await fetch(`https://fal.run/${model}`, {
          method: "POST",
          headers: {
            Authorization: `Key ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (syncRes.ok) {
          const json = (await syncRes.json()) as {
            images?: Array<{
              url?: string;
              content_type?: string;
              width?: number;
              height?: number;
            }>;
            request_id?: string;
          };
          const imageMeta = json.images?.[0];
          const url = imageMeta?.url;
          if (!url) {
            throw new AIProviderError(
              "PROVIDER_ERROR",
              "fal returned no image URL",
            );
          }
          const file = await downloadFalImage(
            url,
            controller.signal,
            imageMeta?.content_type,
          );
          return {
            storageKeyHint: "fal-image.png",
            mimeType: file.mimeType,
            bytes: file.bytes,
            usage: {
              estimatedCredits: 1,
              providerRequestId: json.request_id,
            },
          };
        }

        // Queue fallback when sync endpoint is unavailable / accepted async.
        if (syncRes.status === 429) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "fal.ai rate limit exceeded",
          );
        }

        const queueSubmit = await fetch(
          `https://queue.fal.run/${model}`,
          {
            method: "POST",
            headers: {
              Authorization: `Key ${key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          },
        );
        if (!queueSubmit.ok) {
          const errBody = scrub(await syncRes.text());
          const queueBody = scrub(await queueSubmit.text());
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `fal image failed (sync ${syncRes.status}: ${errBody.slice(0, 120)}; queue ${queueSubmit.status}: ${queueBody.slice(0, 120)})`,
          );
        }

        const queued = (await queueSubmit.json()) as {
          request_id?: string;
          status_url?: string;
          response_url?: string;
        };
        if (!queued.status_url || !queued.response_url) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "fal queue did not return status/response URLs",
          );
        }

        for (let i = 0; i < 45; i += 1) {
          const statusRes = await fetch(queued.status_url, {
            headers: { Authorization: `Key ${key}` },
            signal: controller.signal,
          });
          if (!statusRes.ok) {
            throw new AIProviderError(
              "PROVIDER_ERROR",
              `fal queue status failed (${statusRes.status})`,
            );
          }
          const statusJson = (await statusRes.json()) as { status?: string };
          if (statusJson.status === "COMPLETED") break;
          if (statusJson.status === "FAILED") {
            throw new AIProviderError("PROVIDER_ERROR", "fal queue job failed");
          }
          await new Promise((r) => setTimeout(r, 2000));
        }

        const resultRes = await fetch(queued.response_url, {
          headers: { Authorization: `Key ${key}` },
          signal: controller.signal,
        });
        if (!resultRes.ok) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `fal queue result failed (${resultRes.status})`,
          );
        }
        const resultJson = (await resultRes.json()) as {
          images?: Array<{
            url?: string;
            content_type?: string;
            width?: number;
            height?: number;
          }>;
        };
        const imageMeta = resultJson.images?.[0];
        const url = imageMeta?.url;
        if (!url) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "fal queue returned no image URL",
          );
        }
        const file = await downloadFalImage(
          url,
          controller.signal,
          imageMeta?.content_type,
        );
        return {
          storageKeyHint: "fal-image.png",
          mimeType: file.mimeType,
          bytes: file.bytes,
          usage: {
            estimatedCredits: 1,
            providerRequestId: queued.request_id,
          },
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError("PROVIDER_ERROR", "fal image timed out");
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          scrub(err instanceof Error ? err.message : "fal image failed"),
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
