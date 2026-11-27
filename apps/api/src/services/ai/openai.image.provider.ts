import { env } from "../../config/env.js";
import {
  assertUploadAllowed,
  createStorageProvider,
  UPLOAD_LIMITS,
} from "../storage/index.js";
import { generateLocalPlaceholderImage } from "./local-placeholder.image.js";
import { AIProviderError, type ImageGenerationProvider } from "./types.js";

const OPENAI_IMAGE_TIMEOUT_MS = 120_000;
const OPENAI_IMAGES_URL = "https://api.openai.com/v1/images/generations";
const OPENAI_IMAGE_EDITS_URL = "https://api.openai.com/v1/images/edits";

/** Standard GPT Image sizes supported across the GPT image family. */
export const OPENAI_STANDARD_IMAGE_SIZES = [
  "1024x1024",
  "1536x1024",
  "1024x1536",
] as const;

export type OpenAIStandardImageSize =
  (typeof OPENAI_STANDARD_IMAGE_SIZES)[number];

function scrub(message: string): string {
  let out = message
    .replace(/sk-[a-zA-Z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
  try {
    const key = env().OPENAI_API_KEY?.trim();
    if (key && key.length >= 8) {
      out = out.split(key).join("[redacted]");
    }
  } catch {
    // env may be unavailable during early failures
  }
  return out.slice(0, 280);
}

function supportsArbitrarySize(model: string): boolean {
  // Official docs: gpt-image-2 / gpt-image-2.5-* accept WIDTHxHEIGHT when
  // both edges are divisible by 16 and aspect ratio is within 1:3–3:1.
  return /gpt-image-2(\.|-|$)/i.test(model);
}

function nearestStandardSize(width: number, height: number): OpenAIStandardImageSize {
  const aspect = width / height;
  let best: OpenAIStandardImageSize = "1024x1024";
  let bestScore = Number.POSITIVE_INFINITY;
  for (const size of OPENAI_STANDARD_IMAGE_SIZES) {
    const [w, h] = size.split("x").map(Number) as [number, number];
    const score =
      Math.abs(w / h - aspect) * 10 +
      Math.abs(w - width) / 2000 +
      Math.abs(h - height) / 2000;
    if (score < bestScore) {
      bestScore = score;
      best = size;
    }
  }
  return best;
}

/**
 * Map requested scene dimensions to an OpenAI Images `size` string.
 * Prefer exact 1280×720 (divisible by 16) on gpt-image-2* models;
 * otherwise snap to the nearest standard GPT Image size.
 */
export function mapOpenAIImageSize(
  width?: number,
  height?: number,
  model = "gpt-image-2.5-flare",
): string {
  if (!width || !height || width <= 0 || height <= 0) {
    return "1536x1024";
  }

  if (supportsArbitrarySize(model)) {
    let w = Math.round(width / 16) * 16;
    let h = Math.round(height / 16) * 16;
    w = Math.max(16, Math.min(w, 3840));
    h = Math.max(16, Math.min(h, 2160));
    const ratio = w / h;
    if (ratio >= 1 / 3 && ratio <= 3) {
      return `${w}x${h}`;
    }
  }

  return nearestStandardSize(width, height);
}

export function detectImageMimeType(bytes: Buffer): string | null {
  if (bytes.byteLength < 12) return null;
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function mimeFromOutputFormat(format: string | undefined | null): string {
  switch ((format ?? "png").toLowerCase()) {
    case "jpeg":
    case "jpg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "png":
    default:
      return "image/png";
  }
}

type OpenAIImageJson = {
  created?: number;
  data?: Array<{ b64_json?: string; url?: string }>;
  output_format?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    total_tokens?: number;
  };
};

function isSpendLimitBody(body: string): boolean {
  return /insufficient_quota|project_spend_limit|billing_hard_limit|exceeded.*spend/i.test(
    body,
  );
}

function throwForOpenAIImageStatus(status: number, body: string): never {
  if (status === 429 || isSpendLimitBody(body)) {
    if (isSpendLimitBody(body)) {
      throw new AIProviderError(
        "PROVIDER_ERROR",
        "OpenAI project spend limit reached. Raise the limit at platform.openai.com → Project → Limits, then generate the cover again.",
      );
    }
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images rate limit exceeded. Wait a moment and try again.",
    );
  }
  if (status === 401 || status === 403) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images authentication failed. Check OPENAI_API_KEY configuration.",
    );
  }
  if (status === 400) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      `OpenAI Images bad request (400): ${body || "invalid request"}`,
    );
  }
  if (status >= 500) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      `OpenAI Images upstream error (${status}).`,
    );
  }
  throw new AIProviderError(
    "PROVIDER_ERROR",
    `OpenAI Images failed (${status}): ${body || "invalid response"}`,
  );
}

async function postOpenAIImageGenerations(input: {
  key: string;
  model: string;
  prompt: string;
  size: string;
  outputFormat: string;
  signal: AbortSignal;
}): Promise<Response> {
  return fetch(OPENAI_IMAGES_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: input.model,
      prompt: input.prompt,
      n: 1,
      size: input.size,
      output_format: input.outputFormat,
      quality: "medium",
    }),
    signal: input.signal,
  });
}

async function postOpenAIImageEdits(input: {
  key: string;
  model: string;
  prompt: string;
  size: string;
  refBytes: Buffer;
  refMime: string;
  signal: AbortSignal;
}): Promise<Response> {
  // Edits is pickier about sizes — prefer the nearest standard landscape/square.
  const editSize =
    input.size === "1024x1024" ||
    input.size === "1536x1024" ||
    input.size === "1024x1536"
      ? input.size
      : nearestStandardSize(1536, 1024);

  const ext =
    input.refMime === "image/jpeg"
      ? "jpg"
      : input.refMime === "image/webp"
        ? "webp"
        : "png";

  const form = new FormData();
  form.append("model", input.model);
  form.append("prompt", input.prompt);
  form.append("size", editSize);
  form.append("quality", "medium");
  form.append(
    "image",
    new File([new Uint8Array(input.refBytes)], `reference.${ext}`, {
      type: input.refMime,
    }),
  );

  return fetch(OPENAI_IMAGE_EDITS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${input.key}` },
    body: form,
    signal: input.signal,
  });
}

function decodeOpenAIImageResult(
  json: OpenAIImageJson,
  outputFormat: string,
) {
  const b64 = json.data?.[0]?.b64_json?.trim();
  if (!b64) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images response missing b64_json image data",
    );
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(b64, "base64");
  } catch {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images returned undecodable base64 image data",
    );
  }

  if (bytes.byteLength < 32) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images returned an empty image payload",
    );
  }
  if (bytes.byteLength > UPLOAD_LIMITS.maxBytes) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images payload exceeds maximum allowed size",
    );
  }

  const detected = detectImageMimeType(bytes);
  const mimeType =
    detected ?? mimeFromOutputFormat(json.output_format ?? outputFormat);

  if (!detected) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "OpenAI Images returned data that is not a recognized image",
    );
  }

  try {
    assertUploadAllowed(mimeType, bytes.byteLength);
  } catch {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      `OpenAI image MIME/size not allowed (${mimeType}, ${bytes.byteLength} bytes)`,
    );
  }

  const ext =
    mimeType === "image/jpeg"
      ? "jpg"
      : mimeType === "image/webp"
        ? "webp"
        : "png";

  return {
    storageKeyHint: `openai-image.${ext}`,
    mimeType,
    bytes,
    usage: {
      estimatedCredits: 1,
      inputUnits: json.usage?.input_tokens,
      outputUnits: json.usage?.output_tokens,
      providerRequestId:
        typeof json.created === "number"
          ? `openai-img-${json.created}`
          : undefined,
    },
  };
}

/**
 * OpenAI Images API adapter.
 * Generations: POST /v1/images/generations
 * Edits (reference image): POST /v1/images/edits, with generations fallback.
 * GPT Image models always return base64 (`data[].b64_json`).
 */
export function createOpenAIImageProvider(): ImageGenerationProvider {
  return {
    key: "openai",
    displayName: "OpenAI Images",
    capabilities: ["IMAGE"],
    isConfigured: () => Boolean(env().OPENAI_API_KEY?.trim()),
    async generateImage(request) {
      const key = request.apiKey?.trim() || env().OPENAI_API_KEY?.trim();
      if (!key) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "OpenAI API key missing. Add your key in Settings, or set OPENAI_API_KEY on the server.",
        );
      }
      if (!request.prompt.trim()) {
        throw new AIProviderError("VALIDATION_ERROR", "Prompt is required");
      }

      // gpt-image-1 was shut down Oct 2026 — remap legacy env values.
      const rawModel = env().OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare";
      const model =
        rawModel === "gpt-image-1" || rawModel === "dall-e-2" || rawModel === "dall-e-3"
          ? "gpt-image-2.5-flare"
          : rawModel;
      const size = mapOpenAIImageSize(request.width, request.height, model);
      const outputFormat = "png";

      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        OPENAI_IMAGE_TIMEOUT_MS,
      );

      try {
        let res: Response;
        const referenceKey = request.referenceImageKey?.trim();
        if (referenceKey) {
          const storage = createStorageProvider();
          const refBytes = await storage.getObject(referenceKey);
          const refMime = detectImageMimeType(refBytes) ?? "image/png";
          res = await postOpenAIImageEdits({
            key,
            model,
            prompt: request.prompt,
            size,
            refBytes,
            refMime,
            signal: controller.signal,
          });

          // If edits rejects the file/model/size, fall back to text generations
          // so cover creation still works from headline/content.
          if (!res.ok && (res.status === 400 || res.status === 404)) {
            const editBody = scrub(await res.text());
            console.warn(
              "[openai.image] edits failed; falling back to generations:",
              res.status,
              editBody.slice(0, 300),
            );
            res = await postOpenAIImageGenerations({
              key,
              model,
              prompt: `${request.prompt}\n\n(Reference image could not be applied via edits; create an original cover from the text direction above.)`,
              size,
              outputFormat,
              signal: controller.signal,
            });
          } else if (!res.ok && res.status === 429) {
            const editBody = scrub(await res.text());
            if (isSpendLimitBody(editBody)) {
              throwForOpenAIImageStatus(res.status, editBody);
            }
            // Transient rate limit on edits — try text generations before failing.
            console.warn(
              "[openai.image] edits rate limited; falling back to generations",
            );
            res = await postOpenAIImageGenerations({
              key,
              model,
              prompt: `${request.prompt}\n\n(Reference image temporarily unavailable via edits; create an original cover from the text direction above.)`,
              size,
              outputFormat,
              signal: controller.signal,
            });
          }
        } else {
          res = await postOpenAIImageGenerations({
            key,
            model,
            prompt: request.prompt,
            size,
            outputFormat,
            signal: controller.signal,
          });
        }

        if (!res.ok) {
          const body = scrub(await res.text());
          // Never return a fake gradient for spend/quota failures — surface the real error.
          if (
            res.status === 429 &&
            !isSpendLimitBody(body) &&
            env().NODE_ENV !== "production"
          ) {
            console.warn(
              "[openai.image] rate limited; using local placeholder cover",
            );
            return generateLocalPlaceholderImage(request);
          }
          throwForOpenAIImageStatus(res.status, body);
        }

        let json: OpenAIImageJson;
        try {
          json = (await res.json()) as OpenAIImageJson;
        } catch {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "OpenAI Images returned invalid JSON",
          );
        }

        return decodeOpenAIImageResult(json, outputFormat);
      } catch (err) {
        if (
          err instanceof AIProviderError &&
          /rate limit/i.test(err.message) &&
          !/spend limit|insufficient_quota|billing/i.test(err.message) &&
          env().NODE_ENV !== "production"
        ) {
          console.warn(
            "[openai.image] rate-limit error; using local placeholder cover",
          );
          return generateLocalPlaceholderImage(request);
        }
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `OpenAI Images timed out after ${OPENAI_IMAGE_TIMEOUT_MS}ms`,
          );
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          scrub(err instanceof Error ? err.message : "OpenAI Images failed"),
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
