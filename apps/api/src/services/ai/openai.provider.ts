import { env } from "../../config/env.js";
import {
  AIProviderError,
  type TextGenerationProvider,
  type TextGenerationRequest,
  type TextGenerationResult,
} from "./types.js";

const OPENAI_TIMEOUT_MS = 45_000;

function sanitizeProviderMessage(status: number, body: string): string {
  // Never echo secrets; truncate and strip bearer-like tokens.
  const scrubbed = body
    .replace(/sk-[a-zA-Z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .slice(0, 280);

  if (status === 429) {
    return `OpenAI rate limit exceeded: ${scrubbed || "try again later"}`;
  }
  if (status === 401 || status === 403) {
    return "OpenAI authentication failed. Check OPENAI_API_KEY configuration.";
  }
  if (status >= 500) {
    return `OpenAI upstream error (${status}).`;
  }
  return `OpenAI request failed (${status}): ${scrubbed || "invalid response"}`;
}

export function createOpenAITextProvider(): TextGenerationProvider {
  return {
    key: "openai",
    displayName: "OpenAI",
    capabilities: ["TEXT"],
    isConfigured() {
      // Server key OR per-request BYOK (checked at call time) can satisfy this.
      return Boolean(env().OPENAI_API_KEY?.trim());
    },
    async generateText(
      request: TextGenerationRequest,
    ): Promise<TextGenerationResult> {
      const apiKey = request.apiKey?.trim() || env().OPENAI_API_KEY?.trim();
      if (!apiKey) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "OpenAI API key missing. Add your key in Settings, or set OPENAI_API_KEY on the server.",
        );
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);

      try {
        const response = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: env().OPENAI_MODEL,
              temperature: 0.4,
              messages: [
                ...(request.system
                  ? [{ role: "system", content: request.system }]
                  : []),
                { role: "user", content: request.prompt },
              ],
              max_tokens: request.maxTokens ?? 1200,
            }),
          },
        );

        if (!response.ok) {
          const body = await response.text();
          throw new AIProviderError(
            response.status === 429 ? "PROVIDER_ERROR" : "PROVIDER_ERROR",
            sanitizeProviderMessage(response.status, body),
          );
        }

        let json: {
          id?: string;
          choices?: Array<{ message?: { content?: string | null } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        try {
          json = (await response.json()) as typeof json;
        } catch {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "OpenAI returned a non-JSON response",
          );
        }

        const text = json.choices?.[0]?.message?.content?.trim();
        if (!text) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "OpenAI returned an empty completion",
          );
        }

        return {
          text,
          usage: {
            inputUnits: json.usage?.prompt_tokens,
            outputUnits: json.usage?.completion_tokens,
            providerRequestId: json.id,
          },
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `OpenAI request timed out after ${OPENAI_TIMEOUT_MS}ms`,
          );
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          err instanceof Error ? err.message : "OpenAI request failed",
        );
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
