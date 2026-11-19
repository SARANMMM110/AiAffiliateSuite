import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "../../config/env.js";
import { createStorageProvider } from "../storage/index.js";
import {
  AIProviderError,
  type SpeechGenerationProvider,
  type VoiceTrainingProvider,
} from "./types.js";

const ENGINE_KEY = "openvoice";

function engineBaseUrl(): string {
  return (
    env().LOCAL_VOICE_ENGINE_URL?.replace(/\/$/, "") ||
    "http://127.0.0.1:8095"
  );
}

async function engineFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `${engineBaseUrl()}${path}`;
  try {
    return await fetch(url, init);
  } catch (err) {
    throw new AIProviderError(
      "NOT_CONFIGURED",
      `Local OpenVoice engine unreachable at ${url}. Start services/local-voice-engine (scripts/start_engine.ps1). ${
        err instanceof Error ? err.message : ""
      }`,
    );
  }
}

export async function probeOpenVoiceEngineHealth(): Promise<{
  ok: boolean;
  detail: unknown;
}> {
  try {
    const res = await engineFetch("/health", { method: "GET" });
    const detail = (await res.json().catch(() => null)) as {
      ok?: boolean;
      error?: string | null;
      checkpointsPresent?: boolean;
    } | null;
    const healthy =
      res.ok &&
      Boolean(detail?.ok) &&
      !detail?.error &&
      (detail?.checkpointsPresent !== false);
    return { ok: healthy, detail };
  } catch (err) {
    return {
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

function isConfigured(): boolean {
  // Local engine — configured when URL is set (default loopback). Actual readiness via /health.
  return Boolean(env().LOCAL_VOICE_ENGINE_URL || true);
}

export function createOpenVoiceSpeechProvider(): SpeechGenerationProvider {
  return {
    key: ENGINE_KEY,
    displayName: "Local OpenVoice V2 (CPU)",
    capabilities: ["SPEECH"],
    isConfigured,
    async generateSpeech(request) {
      if (!request.text?.trim()) {
        throw new AIProviderError("VALIDATION_ERROR", "Text is required");
      }
      if (!request.voiceId?.trim()) {
        throw new AIProviderError(
          "VALIDATION_ERROR",
          "Personal OpenVoice voice id is required",
        );
      }
      const language = env().OPENVOICE_DEFAULT_LANGUAGE || "EN";
      const accent = env().OPENVOICE_DEFAULT_ACCENT || "EN-US";
      const body = {
        text: request.text,
        voiceId: request.voiceId,
        language,
        speakingSpeed: request.speakingSpeed ?? 1,
        accent,
        pitch: request.pitch ?? 0,
      };
      // Map optional tone/style only when they affect native params — pitch via body if provided later.
      const res = await engineFetch("/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new AIProviderError(
          res.status === 400 ? "VALIDATION_ERROR" : "PROVIDER_ERROR",
          `OpenVoice synthesize failed (${res.status}): ${msg.slice(0, 500)}`,
        );
      }
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.byteLength < 44) {
        throw new AIProviderError(
          "PROVIDER_ERROR",
          "OpenVoice returned empty or invalid audio",
        );
      }
      return {
        mimeType: res.headers.get("content-type") || "audio/wav",
        bytes,
        usage: {
          estimatedCredits: 1,
          providerRequestId: `openvoice:${request.voiceId}`,
        },
      };
    },
  };
}

export function createOpenVoiceVoiceTrainingProvider(): VoiceTrainingProvider {
  return {
    key: ENGINE_KEY,
    displayName: "Local OpenVoice V2 Voice Preparation (CPU)",
    capabilities: ["VOICE_TRAINING"],
    isConfigured,
    async trainVoice(request) {
      if (!request.sampleStorageKey) {
        throw new AIProviderError("VALIDATION_ERROR", "Sample is required");
      }
      const health = await probeOpenVoiceEngineHealth();
      if (!health.ok) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          `Local OpenVoice engine is not ready: ${JSON.stringify(health.detail)}`,
        );
      }

      const storage = createStorageProvider();
      const bytes = await storage.getObject(request.sampleStorageKey);
      const tmpRoot = await mkdtemp(join(tmpdir(), "aas-openvoice-"));
      const ext = guessExtFromKey(request.sampleStorageKey);
      const samplePath = join(tmpRoot, `sample${ext}`);
      try {
        await writeFile(samplePath, bytes);
        const voiceId =
          request.label?.trim() ||
          `openvoice_${Date.now().toString(36)}`;

        const form = new FormData();
        const blob = new Blob([new Uint8Array(bytes)], {
          type: mimeFromExt(ext),
        });
        form.append("audio", blob, `sample${ext}`);
        form.append("voiceId", voiceId);

        const res = await engineFetch("/prepare-voice", {
          method: "POST",
          body: form,
        });
        if (!res.ok) {
          const msg = await res.text();
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `OpenVoice prepare-voice failed (${res.status}): ${msg.slice(0, 800)}`,
          );
        }
        const json = (await res.json()) as {
          voiceId?: string;
          smokeDurationMs?: number;
        };
        if (!json.voiceId) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "OpenVoice prepare-voice did not return voiceId",
          );
        }
        // Second readiness synthesis via speech path (actual clone check).
        const speech = createOpenVoiceSpeechProvider();
        const probe = await speech.generateSpeech({
          text: "Voice readiness confirmed.",
          voiceId: json.voiceId,
          speakingSpeed: 1,
        });
        if (!probe.bytes.length) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "OpenVoice readiness synthesis returned empty audio",
          );
        }

        return {
          voiceId: json.voiceId,
          usage: {
            estimatedCredits: 1,
            providerRequestId: `openvoice-prepare:${json.voiceId}`,
          },
        };
      } finally {
        await rm(tmpRoot, { recursive: true, force: true }).catch(() => undefined);
      }
    },
  };
}

function guessExtFromKey(key: string): string {
  const lower = key.toLowerCase();
  for (const ext of [".webm", ".mp3", ".wav", ".ogg", ".m4a", ".flac", ".mp4"]) {
    if (lower.endsWith(ext)) return ext;
  }
  return ".wav";
}

function mimeFromExt(ext: string): string {
  switch (ext) {
    case ".mp3":
      return "audio/mpeg";
    case ".webm":
      return "audio/webm";
    case ".ogg":
      return "audio/ogg";
    case ".m4a":
    case ".mp4":
      return "audio/mp4";
    case ".flac":
      return "audio/flac";
    default:
      return "audio/wav";
  }
}

/** Optional cleanup when deleting a local voice profile. */
export async function deleteOpenVoiceVoice(providerVoiceId: string): Promise<void> {
  const id = providerVoiceId.trim();
  if (!id) return;
  const res = await engineFetch(`/voices/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 404) {
    const msg = await res.text();
    throw new AIProviderError(
      "PROVIDER_ERROR",
      `Failed to delete OpenVoice voice: ${msg.slice(0, 300)}`,
    );
  }
}
