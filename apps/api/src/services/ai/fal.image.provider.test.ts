import { afterEach, describe, expect, it, vi } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { AIProviderError } from "./types.js";
import {
  createFalImageProvider,
  downloadFalImage,
} from "./fal.image.provider.js";

function baseEnv(overrides: Record<string, string>) {
  resetEnvCache();
  loadEnv({
    ...process.env,
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: "postgresql://localhost/db",
    SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
    FAL_KEY: "",
    AI_DEFAULT_IMAGE_PROVIDER: "fal",
    ...overrides,
  });
}

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

describe("fal.ai image provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetEnvCache();
  });

  it("reports not configured without FAL_KEY", () => {
    baseEnv({ FAL_KEY: "" });
    expect(createFalImageProvider().isConfigured()).toBe(false);
  });

  it("returns image bytes from a successful fal.run response", async () => {
    baseEnv({
      FAL_KEY: "fal-test-key-should-not-leak",
      FAL_IMAGE_MODEL: "fal-ai/flux/schnell",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("https://fal.run/")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              images: [
                {
                  // Public host so SSRF DNS checks can pass in CI/dev.
                  url: "https://example.com/generated.png",
                  content_type: "image/png",
                  width: 512,
                  height: 512,
                },
              ],
              request_id: "req-test-1",
            }),
            text: async () => "",
          };
        }
        if (url.includes("example.com/generated.png")) {
          return {
            ok: true,
            status: 200,
            headers: { get: () => "image/png" },
            arrayBuffer: async () =>
              TINY_PNG.buffer.slice(
                TINY_PNG.byteOffset,
                TINY_PNG.byteOffset + TINY_PNG.byteLength,
              ),
          };
        }
        throw new Error(`unexpected fetch ${url}`);
      }),
    );

    const result = await createFalImageProvider().generateImage({
      prompt: "A simple product still on a white background",
      width: 512,
      height: 512,
    });

    expect(result.mimeType).toBe("image/png");
    expect(result.bytes.byteLength).toBeGreaterThan(30);
    expect(result.usage.providerRequestId).toBe("req-test-1");
    expect(JSON.stringify(result)).not.toContain("fal-test-key-should-not-leak");
  });

  it("scrubs secrets from provider errors", async () => {
    baseEnv({ FAL_KEY: "fal-test-key-should-not-leak" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 401,
        text: async () =>
          "unauthorized fal-test-key-should-not-leak Key abcdef0123456789abcdef0123456789",
        json: async () => ({}),
      })),
    );

    await expect(
      createFalImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toBeInstanceOf(AIProviderError);

    try {
      await createFalImageProvider().generateImage({ prompt: "hi" });
    } catch (err) {
      const message = String((err as Error).message);
      expect(message).not.toContain("fal-test-key-should-not-leak");
    }
  });
});

describe("downloadFalImage safety", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects private or local image URLs", async () => {
    await expect(
      downloadFalImage(
        "http://127.0.0.1/secret.png",
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("rejects disallowed MIME after download", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => "text/plain" },
        arrayBuffer: async () => Buffer.alloc(64, 1).buffer,
      })),
    );

    await expect(
      downloadFalImage(
        "https://example.com/file.txt",
        new AbortController().signal,
        "text/plain",
      ),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });
});
