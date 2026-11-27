import { env } from "../../config/env.js";
import {
  AIProviderError,
  type TextGenerationProvider,
  type TextGenerationRequest,
  type TextGenerationResult,
} from "./types.js";

const ANTHROPIC_TIMEOUT_MS = 90_000;
const ANTHROPIC_MESSAGES_URL = "https://api.anthropic.com/v1/messages";

function sanitizeProviderMessage(status: number, body: string): string {
  const scrubbed = body
    .replace(/sk-ant-[a-zA-Z0-9_-]+/g, "[redacted]")
    .replace(/sk-[a-zA-Z0-9_-]+/g, "[redacted]")
    .slice(0, 280);

  if (status === 429) {
    return `Anthropic rate limit exceeded: ${scrubbed || "try again later"}`;
  }
  if (status === 401 || status === 403) {
    return "Anthropic authentication failed. Check ANTHROPIC_API_KEY configuration.";
  }
  if (status >= 500) {
    return `Anthropic upstream error (${status}).`;
  }
  return `Anthropic request failed (${status}): ${scrubbed || "invalid response"}`;
}

function extractText(
  content: Array<{ type?: string; text?: string }> | undefined,
): string | null {
  if (!content?.length) return null;
  const parts = content
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text!.trim())
    .filter(Boolean);
  return parts.length ? parts.join("\n").trim() : null;
}

export function createAnthropicTextProvider(): TextGenerationProvider {
  return {
    key: "anthropic",
    displayName: "Anthropic Claude",
    capabilities: ["TEXT"],
    isConfigured() {
      return Boolean(env().ANTHROPIC_API_KEY?.trim());
    },
    async generateText(
      request: TextGenerationRequest,
    ): Promise<TextGenerationResult> {
      const apiKey = env().ANTHROPIC_API_KEY?.trim();
      if (!apiKey) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "ANTHROPIC_API_KEY is not configured. Set it server-side and AI_DEFAULT_TEXT_PROVIDER=anthropic.",
        );
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), ANTHROPIC_TIMEOUT_MS);

      try {
        // Sonnet 5.5 rejects legacy sampling params (temperature, etc.).
        const response = await fetch(ANTHROPIC_MESSAGES_URL, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": env().ANTHROPIC_API_VERSION,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: env().ANTHROPIC_MODEL,
            max_tokens: request.maxTokens ?? 4096,
            ...(request.system ? { system: request.system } : {}),
            messages: [{ role: "user", content: request.prompt }],
            output_config: { effort: env().ANTHROPIC_EFFORT },
          }),
        });

        if (!response.ok) {
          const body = await response.text();
          throw new AIProviderError(
            "PROVIDER_ERROR",
            sanitizeProviderMessage(response.status, body),
          );
        }

        let json: {
          id?: string;
          content?: Array<{ type?: string; text?: string }>;
          usage?: { input_tokens?: number; output_tokens?: number };
        };
        try {
          json = (await response.json()) as typeof json;
        } catch {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "Anthropic returned a non-JSON response",
          );
        }

        const text = extractText(json.content);
        if (!text) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "Anthropic returned an empty completion",
          );
        }

        return {
          text,
          usage: {
            inputUnits: json.usage?.input_tokens,
            outputUnits: json.usage?.output_tokens,
            providerRequestId: json.id,
          },
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `Anthropic request timed out after ${ANTHROPIC_TIMEOUT_MS}ms`,
          );
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          err instanceof Error ? err.message : "Anthropic request failed",
        );
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
