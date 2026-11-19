import { afterEach, describe, expect, it, vi } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { extensionForMime } from "../rendering/media-extensions.js";
import { AIProviderError } from "./types.js";
import {
  createOpenAIImageProvider,
  detectImageMimeType,
  mapOpenAIImageSize,
} from "./openai.image.provider.js";

/** Minimal valid 1×1 PNG (same fixture as test image provider). */
const TEST_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const TEST_PNG = Buffer.from(TEST_PNG_B64, "base64");

function baseEnv(extra: Record<string, string> = {}) {
  resetEnvCache();
  return loadEnv({
    ...process.env,
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: "postgresql://localhost/db",
    SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
    OPENAI_API_KEY: "sk-test-should-not-leak",
    OPENAI_IMAGE_MODEL: "gpt-image-2.5-flare",
    AI_DEFAULT_IMAGE_PROVIDER: "openai",
    ...extra,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetEnvCache();
});

describe("mapOpenAIImageSize", () => {
  it("maps 1280×720 to exact size on gpt-image-2.5-flare", () => {
    expect(mapOpenAIImageSize(1280, 720, "gpt-image-2.5-flare")).toBe(
      "1280x720",
    );
  });

  it("maps landscape request to 1536x1024 on models without arbitrary sizes", () => {
    expect(mapOpenAIImageSize(1280, 720, "gpt-image-1.5")).toBe("1536x1024");
  });

  it("defaults missing dimensions to landscape 1536x1024", () => {
    expect(mapOpenAIImageSize(undefined, undefined, "gpt-image-2.5-flare")).toBe(
      "1536x1024",
    );
  });

  it("snaps non-divisible-by-16 dimensions on gpt-image-2*", () => {
    expect(mapOpenAIImageSize(1281, 721, "gpt-image-2.5-flare")).toBe(
      "1280x720",
    );
  });
});

describe("detectImageMimeType", () => {
  it("detects PNG magic bytes", () => {
    expect(detectImageMimeType(TEST_PNG)).toBe("image/png");
  });

  it("returns null for garbage", () => {
    expect(detectImageMimeType(Buffer.from("not-an-image"))).toBeNull();
  });
});

describe("OpenAI image provider", () => {
  it("reports not configured without OPENAI_API_KEY", () => {
    baseEnv({ OPENAI_API_KEY: "" });
    expect(createOpenAIImageProvider().isConfigured()).toBe(false);
  });

  it("returns decoded PNG bytes from a successful b64_json response", async () => {
    baseEnv();
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        model?: string;
        size?: string;
        n?: number;
        output_format?: string;
        response_format?: string;
      };
      expect(body.model).toBe("gpt-image-2.5-flare");
      expect(body.size).toBe("1280x720");
      expect(body.n).toBe(1);
      expect(body.output_format).toBe("png");
      expect(body.response_format).toBeUndefined();
      return {
        ok: true,
        status: 200,
        json: async () => ({
          created: 1_700_000_000,
          output_format: "png",
          data: [{ b64_json: TEST_PNG_B64 }],
          usage: { input_tokens: 10, output_tokens: 20, total_tokens: 30 },
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createOpenAIImageProvider().generateImage({
      prompt: "Product still for NovaDesk",
      width: 1280,
      height: 720,
    });

    expect(result.mimeType).toBe("image/png");
    expect(extensionForMime(result.mimeType, "image")).toBe("png");
    expect(result.storageKeyHint).toBe("openai-image.png");
    expect(result.bytes.equals(TEST_PNG)).toBe(true);
    expect(result.usage.inputUnits).toBe(10);
    expect(result.usage.outputUnits).toBe(20);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(calledUrl).toBe("https://api.openai.com/v1/images/generations");
  });

  it("throws NOT_CONFIGURED when key is missing at call time", async () => {
    baseEnv({ OPENAI_API_KEY: "" });
    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("maps HTTP 401 to authentication error without leaking the key", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 401,
        text: async () => "invalid sk-test-should-not-leak",
      })),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toBeInstanceOf(AIProviderError);

    try {
      await createOpenAIImageProvider().generateImage({ prompt: "hi" });
    } catch (err) {
      const message = String((err as Error).message);
      expect(message).toMatch(/authentication failed/i);
      expect(message).not.toContain("sk-test-should-not-leak");
    }
  });

  it("maps HTTP 400 to a scrubbed bad-request error", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 400,
        text: async () =>
          'invalid_request Bearer sk-test-should-not-leak size unsupported',
      })),
    );

    try {
      await createOpenAIImageProvider().generateImage({ prompt: "hi" });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AIProviderError);
      const message = String((err as Error).message);
      expect(message).toMatch(/400/);
      expect(message).not.toContain("sk-test-should-not-leak");
      expect(message).not.toMatch(/Bearer\s+sk-/i);
    }
  });

  it("maps HTTP 429 to rate-limit error", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 429,
        text: async () => "rate limit",
      })),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      message: expect.stringMatching(/rate limit/i),
    });
  });

  it("maps HTTP 500 to upstream error", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 500,
        text: async () => "boom sk-test-should-not-leak",
      })),
    );

    try {
      await createOpenAIImageProvider().generateImage({ prompt: "hi" });
      expect.unreachable();
    } catch (err) {
      const message = String((err as Error).message);
      expect(message).toMatch(/upstream error \(500\)/i);
      expect(message).not.toContain("sk-test-should-not-leak");
    }
  });

  it("handles timeout / AbortError", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const err = new Error("aborted");
        err.name = "AbortError";
        throw err;
      }),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      message: expect.stringMatching(/timed out/i),
    });
  });

  it("rejects invalid JSON responses", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("Unexpected token");
        },
      })),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/invalid JSON/i),
    });
  });

  it("rejects responses missing b64_json", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ url: "https://example.com/should-not-be-used.png" }],
        }),
      })),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/missing b64_json/i),
    });
  });

  it("rejects invalid base64 / non-image payloads", async () => {
    baseEnv();
    // Longer than the empty-payload guard (<32 bytes) but not a real image.
    const junk = Buffer.from("not-an-image-payload-xxxxxxxxxxxxxxxxxxxx");
    expect(junk.byteLength).toBeGreaterThanOrEqual(32);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ b64_json: junk.toString("base64") }],
        }),
      })),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/not a recognized image/i),
    });
  });

  it("rejects empty decoded payloads", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ b64_json: Buffer.alloc(8).toString("base64") }],
        }),
      })),
    );

    await expect(
      createOpenAIImageProvider().generateImage({ prompt: "hi" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/empty image payload/i),
    });
  });
});
