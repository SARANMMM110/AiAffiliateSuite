import { env } from "../../config/env.js";
import { assertCreatomateApiUrl } from "../media/public-api-url.js";
import { absoluteSignedMediaUrl } from "../media/signed-url.js";
import type { VideoRenderer } from "./types.js";

function scrub(message: string): string {
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/sk_[a-zA-Z0-9]+/g, "[redacted]");
}

type CreatomateRender = {
  id?: string;
  status?: string;
  url?: string;
  error_message?: string;
  duration?: number;
  width?: number;
  height?: number;
};

async function pollRender(
  apiKey: string,
  renderId: string,
  signal: AbortSignal,
): Promise<CreatomateRender> {
  for (let i = 0; i < 60; i += 1) {
    const res = await fetch(
      `https://api.creatomate.com/v2/renders/${encodeURIComponent(renderId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal,
      },
    );
    if (!res.ok) {
      throw new Error(`Creatomate status failed (${res.status})`);
    }
    const json = (await res.json()) as CreatomateRender;
    if (json.status === "succeeded") return json;
    if (json.status === "failed") {
      throw new Error(json.error_message || "Creatomate render failed");
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Creatomate render timed out");
}

/**
 * Creatomate cloud renderer.
 * Scene assets must be reachable by Creatomate via short-lived signed URLs
 * (`API_URL` must be publicly reachable — localhost is not).
 */
export function createCreatomateRenderer(): VideoRenderer {
  return {
    key: "creatomate",
    isConfigured: () => Boolean(env().CREATOMATE_API_KEY?.trim()),
    async render(input) {
      const apiKey = env().CREATOMATE_API_KEY?.trim();
      if (!apiKey) {
        throw new Error(
          "CREATOMATE_API_KEY is not configured. Set it server-side only; never expose it to the browser.",
        );
      }
      assertCreatomateApiUrl(env().API_URL);

      // Expect scene metadata to include asset ids when used from video.service.
      // Fallback path: this renderer is invoked with bytes only from processVideoRender —
      // so Creatomate path requires processVideoRender to pass signed URLs.
      // For bytes-only calls we reject with a clear message.
      const withUrls = input as typeof input & {
        sceneAssetUrls?: Array<{ imageUrl: string; audioUrl: string }>;
      };
      if (!withUrls.sceneAssetUrls?.length) {
        throw new Error(
          "Creatomate renderer requires signed scene asset URLs (publicly reachable API_URL or S3).",
        );
      }

      const elements = withUrls.sceneAssetUrls.map((scene) => ({
        type: "composition",
        track: 1,
        elements: [
          { type: "audio", source: scene.audioUrl },
          {
            type: "image",
            source: scene.imageUrl,
            fit: "cover",
            width: "100%",
            height: "100%",
          },
        ],
      }));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 180_000);
      try {
        const createRes = await fetch("https://api.creatomate.com/v2/renders", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            output_format: "mp4",
            width: input.width,
            height: input.height,
            elements,
          }),
          signal: controller.signal,
        });
        if (!createRes.ok) {
          const body = scrub(await createRes.text());
          throw new Error(
            `Creatomate submit failed (${createRes.status}): ${body.slice(0, 200)}`,
          );
        }
        const created = (await createRes.json()) as CreatomateRender;
        if (!created.id) throw new Error("Creatomate returned no render id");

        const finished = await pollRender(apiKey, created.id, controller.signal);
        if (!finished.url) throw new Error("Creatomate succeeded without URL");

        const fileRes = await fetch(finished.url, { signal: controller.signal });
        if (!fileRes.ok) throw new Error("Failed to download Creatomate MP4");
        const bytes = Buffer.from(await fileRes.arrayBuffer());

        return {
          mimeType: "video/mp4",
          bytes,
          width: finished.width ?? input.width,
          height: finished.height ?? input.height,
          durationSec: finished.duration ?? Math.max(1, input.scenes.length),
          rendererKey: "creatomate",
        };
      } catch (err) {
        if (err instanceof Error) {
          throw new Error(scrub(err.message));
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export { absoluteSignedMediaUrl };
