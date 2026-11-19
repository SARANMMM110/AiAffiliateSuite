import { randomUUID } from "node:crypto";
import type {
  CloneVoiceVariantInput,
  CreateBuiltInVoiceProfileInput,
  CreateVoiceProfileInput,
  UpdateVoiceProfileInput,
  VoicePreviewInput,
  VoiceProfileSource,
} from "@aas/shared";
import {
  OPENAI_BUILTIN_VOICE_SOURCE,
  isOpenAISpeechVoiceAllowed,
  resolveOpenAISpeechVoice,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { AIProviderError } from "../../services/ai/types.js";
import { enqueueJob } from "../../services/jobs/job.service.js";
import { extensionForMime } from "../../services/rendering/media-extensions.js";
import {
  assertUploadAllowed,
  createStorageProvider,
} from "../../services/storage/index.js";
import {
  badRequest,
  forbidden,
  notFound,
} from "../../utils/errors.js";
import { applyCreditTransaction } from "../credits/credit.service.js";
import { analyzeVoiceSample } from "../../services/voice/voice-analysis.js";
import { normalizeVoiceSampleToWav } from "../../services/voice/normalize-voice-sample.js";
import { measureAudioDurationSec } from "../../services/rendering/audio-duration.js";
import type { VoiceQualityControls } from "@aas/shared";
import { VoiceQualityControlsSchema } from "@aas/shared";

type VoiceMetadata = {
  source?: string;
  analysis?: unknown;
  preferredSettings?: unknown;
  savedConfigurations?: Array<{
    id: string;
    name: string;
    settings: VoiceQualityControls;
    createdAt: string;
    updatedAt: string;
  }>;
  [key: string]: unknown;
};

export function readVoiceSource(
  providerKey: string,
  metadata: unknown,
): VoiceProfileSource | null {
  const meta =
    metadata && typeof metadata === "object"
      ? (metadata as VoiceMetadata)
      : null;
  if (meta?.source === OPENAI_BUILTIN_VOICE_SOURCE) {
    return OPENAI_BUILTIN_VOICE_SOURCE;
  }
  if (providerKey === "elevenlabs") return "legacy";
  if (providerKey === "test" || providerKey === "stub") return "trained";
  if (providerKey === "openai") return "trained";
  if (providerKey === "openvoice") return "trained";
  return null;
}

/** Personal custom voice = READY, owned, not an OpenAI built-in catalog voice. */
export async function requireReadyPersonalCustomVoice(
  userId: string,
  voiceProfileId: string | null | undefined,
) {
  if (!voiceProfileId?.trim()) {
    throw badRequest(
      "A READY personal custom voice is required. Complete Voice Training before creating videos.",
    );
  }
  const voice = await prisma.voiceProfile.findFirst({
    where: {
      id: voiceProfileId,
      userId,
      status: "READY",
    },
  });
  if (!voice) {
    throw badRequest(
      "Selected voice is not ready or does not belong to you. Complete Voice Training first.",
    );
  }
  const source = readVoiceSource(voice.providerKey, voice.metadata);
  if (source === OPENAI_BUILTIN_VOICE_SOURCE) {
    throw badRequest(
      "Built-in AI voices cannot be used for Video Studio. Create a personal custom voice in Voice Training.",
    );
  }
  if (!voice.providerVoiceId?.trim()) {
    throw badRequest(
      "Personal voice is missing a provider voice id. Re-train your voice in Voice Training.",
    );
  }
  return voice;
}

function readMeta(metadata: unknown): VoiceMetadata {
  return metadata && typeof metadata === "object"
    ? (metadata as VoiceMetadata)
    : {};
}

function mapVoice(row: {
  id: string;
  name: string;
  status: string;
  providerKey: string;
  providerVoiceId?: string | null;
  metadata?: unknown;
  consentAcceptedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  lastTrainedAt: Date | null;
  previewAssetId?: string | null;
  trainingJobs?: Array<{ status: string; errorMessage?: string | null }>;
}) {
  const meta = readMeta(row.metadata);
  const preferred = VoiceQualityControlsSchema.safeParse(meta.preferredSettings);
  const latestJob = row.trainingJobs?.[0];
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    providerKey: row.providerKey,
    providerVoiceId: row.providerVoiceId ?? null,
    source: readVoiceSource(row.providerKey, row.metadata),
    trainingStatus: latestJob?.status ?? null,
    lastTrainingError:
      latestJob?.status === "FAILED"
        ? latestJob.errorMessage?.trim() || "Training failed"
        : null,
    previewAssetId: row.previewAssetId ?? null,
    previewUrl: row.previewAssetId ? `/api/uploads/${row.previewAssetId}` : null,
    consentAcceptedAt: row.consentAcceptedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lastTrainedAt: row.lastTrainedAt?.toISOString() ?? null,
    analysis: meta.analysis ?? null,
    preferredSettings: preferred.success ? preferred.data : null,
    savedConfigurations: Array.isArray(meta.savedConfigurations)
      ? meta.savedConfigurations
      : [],
  };
}

/**
 * When the active speech provider is OpenAI, reject legacy/non-builtin voice ids
 * before calling the network.
 */
export function assertSpeechVoiceCompatibleWithProvider(
  providerVoiceId: string | null | undefined,
): void {
  const registry = getAIRegistry();
  if (registry.speech.key !== "openai") return;
  const id = providerVoiceId?.trim();
  if (!id) return;
  const model = env().OPENAI_TTS_MODEL || "tts-1";
  if (!isOpenAISpeechVoiceAllowed(model, id)) {
    throw new AIProviderError(
      "VALIDATION_ERROR",
      `Voice id "${id}" is not a supported OpenAI built-in voice for model "${model}". ` +
        "Select a built-in OpenAI voice profile (Voice Studio) instead of a legacy cloned voice id.",
    );
  }
}

async function requireOwnedVoice(
  voiceId: string,
  userId: string,
  role: string,
) {
  const voice = await prisma.voiceProfile.findUnique({ where: { id: voiceId } });
  if (!voice || voice.status === "DELETED") {
    throw notFound("Voice profile not found");
  }
  if (voice.userId !== userId && role !== "ADMIN") {
    throw forbidden("You do not own this voice profile");
  }
  return voice;
}

export async function listVoices(userId: string) {
  const items = await prisma.voiceProfile.findMany({
    where: { userId, status: { not: "DELETED" } },
    orderBy: { updatedAt: "desc" },
    include: {
      trainingJobs: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  return { items: items.map(mapVoice) };
}

export async function getVoice(voiceId: string, userId: string, role: string) {
  const voice = await requireOwnedVoice(voiceId, userId, role);
  const jobs = await prisma.voiceTrainingJob.findMany({
    where: { voiceProfileId: voiceId },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return {
    voice: mapVoice({ ...voice, trainingJobs: jobs.slice(0, 1) }),
    trainingJobs: jobs.map((j) => ({
      id: j.id,
      status: j.status,
      errorMessage: j.errorMessage,
      createdAt: j.createdAt.toISOString(),
      completedAt: j.completedAt?.toISOString() ?? null,
    })),
  };
}

export async function createVoice(
  userId: string,
  input: CreateVoiceProfileInput,
  consentIp?: string,
) {
  const { assertFeatureEnabled } = await import("../plans/plan-limits.js");
  await assertFeatureEnabled(userId, "voiceTraining", "Voice training");

  if (input.consentConfirmed !== true) {
    throw badRequest("Voice cloning consent is required");
  }
  const registry = getAIRegistry();
  const voice = await prisma.voiceProfile.create({
    data: {
      userId,
      name: input.name,
      status: "DRAFT",
      providerKey: registry.voiceTraining.key,
      consentAcceptedAt: new Date(),
      consentStatement: input.consentStatement,
      consentIp: consentIp ?? null,
      metadata: { source: "trained" },
    },
  });
  return { voice: mapVoice(voice) };
}

/**
 * Create a READY OpenAI built-in voice profile — no sample, training, or clone credits.
 */
export async function createBuiltInVoice(
  userId: string,
  input: CreateBuiltInVoiceProfileInput,
  acknowledgmentIp?: string,
) {
  const { assertFeatureEnabled } = await import("../plans/plan-limits.js");
  await assertFeatureEnabled(userId, "voiceTraining", "Voice training");

  if (input.aiGeneratedAcknowledged !== true) {
    throw badRequest(
      "Acknowledgment is required: built-in voices are AI-generated, not cloned.",
    );
  }

  const model = env().OPENAI_TTS_MODEL || "tts-1";
  let voiceId: string;
  try {
    voiceId = resolveOpenAISpeechVoice(model, input.builtInVoiceId);
  } catch (err) {
    throw badRequest(
      err instanceof Error
        ? err.message
        : "Unsupported OpenAI built-in voice for the configured speech model",
    );
  }

  const name =
    input.name?.trim() ||
    `OpenAI ${voiceId.charAt(0).toUpperCase()}${voiceId.slice(1)}`;

  const voice = await prisma.voiceProfile.create({
    data: {
      userId,
      name,
      status: "READY",
      providerKey: "openai",
      providerVoiceId: voiceId,
      sampleAssetId: null,
      consentAcceptedAt: new Date(),
      consentStatement: input.acknowledgmentStatement,
      consentIp: acknowledgmentIp ?? null,
      metadata: {
        source: OPENAI_BUILTIN_VOICE_SOURCE,
        builtInVoiceId: voiceId,
        speechModel: model,
      },
    },
  });

  return { voice: mapVoice(voice) };
}

export async function updateVoice(
  voiceId: string,
  userId: string,
  role: string,
  input: UpdateVoiceProfileInput,
) {
  const existing = await requireOwnedVoice(voiceId, userId, role);
  const meta = readMeta(existing.metadata);
  if (input.preferredSettings) {
    meta.preferredSettings = input.preferredSettings;
  }
  const voice = await prisma.voiceProfile.update({
    where: { id: voiceId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.preferredSettings
        ? { metadata: meta as object }
        : {}),
    },
  });
  return { voice: mapVoice(voice) };
}

export async function saveVoiceConfiguration(
  voiceId: string,
  userId: string,
  role: string,
  input: { name: string; settings: VoiceQualityControls },
) {
  const existing = await requireOwnedVoice(voiceId, userId, role);
  const meta = readMeta(existing.metadata);
  const now = new Date().toISOString();
  const configs = Array.isArray(meta.savedConfigurations)
    ? [...meta.savedConfigurations]
    : [];
  const id = randomUUID();
  configs.unshift({
    id,
    name: input.name,
    settings: input.settings,
    createdAt: now,
    updatedAt: now,
  });
  meta.savedConfigurations = configs.slice(0, 20);
  meta.preferredSettings = input.settings;
  const voice = await prisma.voiceProfile.update({
    where: { id: voiceId },
    data: { metadata: meta as object },
  });
  return { voice: mapVoice(voice), configurationId: id };
}

/**
 * Save current delivery controls as a new READY personal voice profile that
 * reuses the source trained voice id (no re-recording / re-training).
 */
export async function cloneVoiceVariant(
  voiceId: string,
  userId: string,
  role: string,
  input: CloneVoiceVariantInput,
) {
  const source = await requireOwnedVoice(voiceId, userId, role);
  if (source.status !== "READY") {
    throw badRequest("Only a READY personal voice can be saved as a separate voice.");
  }
  const sourceKind = readVoiceSource(source.providerKey, source.metadata);
  if (sourceKind === OPENAI_BUILTIN_VOICE_SOURCE) {
    throw badRequest(
      "Built-in catalog voices cannot be saved as personal voice variants.",
    );
  }
  if (!source.providerVoiceId?.trim()) {
    throw badRequest(
      "This voice is missing a provider voice id. Re-train it before saving a variant.",
    );
  }

  const sourceMeta = readMeta(source.metadata);
  const rootId =
    typeof sourceMeta.parentVoiceId === "string" && sourceMeta.parentVoiceId
      ? sourceMeta.parentVoiceId
      : source.id;

  const voice = await prisma.voiceProfile.create({
    data: {
      userId,
      name: input.name,
      status: "READY",
      providerKey: source.providerKey,
      providerVoiceId: source.providerVoiceId,
      sampleAssetId: source.sampleAssetId,
      previewAssetId: null,
      lastTrainedAt: source.lastTrainedAt ?? new Date(),
      consentAcceptedAt: source.consentAcceptedAt,
      consentStatement: source.consentStatement,
      consentIp: source.consentIp,
      metadata: {
        source: sourceMeta.source === "legacy" ? "legacy" : "trained",
        parentVoiceId: rootId,
        variantOf: source.id,
        preferredSettings: input.settings,
        analysis: sourceMeta.analysis ?? undefined,
      },
    },
  });

  return { voice: mapVoice(voice) };
}

export async function deleteVoice(voiceId: string, userId: string, role: string) {
  const voice = await requireOwnedVoice(voiceId, userId, role);
  const sharedProviderId = voice.providerVoiceId?.trim() || null;
  let otherProfilesUsingProvider = 0;
  if (sharedProviderId) {
    otherProfilesUsingProvider = await prisma.voiceProfile.count({
      where: {
        userId: voice.userId,
        providerVoiceId: sharedProviderId,
        status: { not: "DELETED" },
        id: { not: voice.id },
      },
    });
  }

  // Only tear down the remote clone when no other profiles still share it.
  if (otherProfilesUsingProvider === 0) {
    if (voice.providerKey === "openvoice" && sharedProviderId) {
      try {
        const { deleteOpenVoiceVoice } = await import(
          "../../services/ai/openvoice.provider.js"
        );
        await deleteOpenVoiceVoice(sharedProviderId);
      } catch {
        // Soft-delete locally even if engine cleanup fails.
      }
    }
    if (voice.providerKey === "elevenlabs" && sharedProviderId) {
      try {
        const { deleteElevenLabsVoice } = await import(
          "../../services/ai/elevenlabs.provider.js"
        );
        await deleteElevenLabsVoice(sharedProviderId);
      } catch {
        // Soft-delete locally even if remote deletion fails; report in job logs later.
      }
    }
  }

  await prisma.voiceProfile.update({
    where: { id: voice.id },
    data: { status: "DELETED", providerVoiceId: null },
  });
  return { deleted: true as const };
}

export async function attachSampleAndEnqueueTraining(input: {
  voiceId: string;
  userId: string;
  role: string;
  file: Express.Multer.File;
}) {
  const voice = await requireOwnedVoice(input.voiceId, input.userId, input.role);
  if (!voice.consentAcceptedAt) {
    throw badRequest("Consent is required before training");
  }
  if (voice.status === "TRAINING") {
    throw badRequest(
      "This voice is already training. Wait for it to finish before uploading another sample.",
    );
  }

  try {
    assertUploadAllowed(input.file.mimetype, input.file.size);
  } catch (err) {
    throw badRequest(err instanceof Error ? err.message : "Invalid upload");
  }
  if (!input.file.mimetype.startsWith("audio/")) {
    throw badRequest("Voice samples must be audio files");
  }
  if (input.file.size < 8_000) {
    throw badRequest("Recording is too short or empty");
  }
  if (input.file.size > 15 * 1024 * 1024) {
    throw badRequest("Recording exceeds 15MB limit");
  }

  const registry = getAIRegistry();
  if (!registry.voiceTraining.isConfigured()) {
    throw badRequest(
      "Voice training provider is not configured. For free local personal voice set AI_DEFAULT_VOICE_TRAINING_PROVIDER=openvoice (and start services/local-voice-engine). For CI use test. OpenAI built-in TTS cannot clone a personal recording.",
    );
  }

  // Browser MediaRecorder usually uploads webm/ogg — convert to PCM WAV so
  // local signal analysis and OpenVoice training both receive full metrics.
  let normalized: Awaited<ReturnType<typeof normalizeVoiceSampleToWav>>;
  try {
    normalized = await normalizeVoiceSampleToWav({
      buffer: input.file.buffer,
      mimeType: input.file.mimetype,
      originalName: input.file.originalname,
    });
  } catch (err) {
    throw badRequest(
      err instanceof Error
        ? err.message
        : "Could not process the recording. Try again with a clearer sample.",
    );
  }

  const cost = env().CREDIT_COST_VOICE_TRAINING;
  const referenceId = `voice-train:${voice.id}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId: input.userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Voice training",
      referenceId,
      metadata: { feature: "voice_training", voiceId: voice.id },
    });
  }

  const storage = createStorageProvider();
  const safeName = normalized.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `users/${input.userId}/voices/${voice.id}/${randomUUID()}-${safeName}`;
  const stored = await storage.putObject({
    key,
    body: normalized.buffer,
    mimeType: normalized.mimeType,
  });

  let durationSec: number | null = null;
  try {
    durationSec = await measureAudioDurationSec(
      normalized.buffer,
      normalized.mimeType,
    );
  } catch {
    durationSec = null;
  }
  const rawAnalysis = analyzeVoiceSample({
    buffer: normalized.buffer,
    mimeType: normalized.mimeType,
    durationSec,
  });
  const analysis = {
    ...rawAnalysis,
    qualityFlags: normalized.converted
      ? [
          "converted_from_browser_audio",
          ...rawAnalysis.qualityFlags.filter(
            (f) => f !== "non_wav_limited_metrics",
          ),
        ]
      : rawAnalysis.qualityFlags,
  };

  const asset = await prisma.generatedAsset.create({
    data: {
      userId: input.userId,
      kind: "AUDIO",
      status: "READY",
      storageKey: stored.key,
      mimeType: stored.mimeType,
      byteSize: stored.byteSize,
      checksum: stored.checksum,
      metadata: { purpose: "voice_sample", analysis },
      creditTransactionId: debit?.transaction.id,
    },
  });

  const trainingJob = await prisma.voiceTrainingJob.create({
    data: {
      voiceProfileId: voice.id,
      userId: input.userId,
      status: "PENDING",
      providerKey: registry.voiceTraining.key,
      sampleAssetId: asset.id,
      creditTransactionId: debit?.transaction.id,
    },
  });

  const prevMeta = readMeta(voice.metadata);
  await prisma.voiceProfile.update({
    where: { id: voice.id },
    data: {
      status: "TRAINING",
      sampleAssetId: asset.id,
      metadata: { ...prevMeta, analysis, analysisStatus: "ANALYZED" } as object,
    },
  });

  const background = await enqueueJob({
    userId: input.userId,
    type: "VOICE_TRAINING",
    resourceType: "VoiceTrainingJob",
    resourceId: trainingJob.id,
    idempotencyKey: `voice-train-job:${trainingJob.id}`,
    payload: {
      voiceProfileId: voice.id,
      trainingJobId: trainingJob.id,
      sampleStorageKey: stored.key,
      sampleAssetId: asset.id,
      debitTransactionId: debit?.transaction.id ?? null,
      creditCost: cost,
    },
  });

  await prisma.voiceTrainingJob.update({
    where: { id: trainingJob.id },
    data: { backgroundJobId: background.id },
  });

  return {
    trainingJob: {
      id: trainingJob.id,
      status: trainingJob.status,
      backgroundJobId: background.id,
    },
    analysis,
  };
}

export async function getTrainingStatus(
  voiceId: string,
  userId: string,
  role: string,
) {
  const voice = await requireOwnedVoice(voiceId, userId, role);
  const job = await prisma.voiceTrainingJob.findFirst({
    where: { voiceProfileId: voiceId },
    orderBy: { createdAt: "desc" },
  });
  if (!job) {
    return {
      status: voice.status,
      jobStatus: null as string | null,
      job: null,
    };
  }
  return {
    /** Voice profile status (READY when custom voice registration succeeded). */
    status: voice.status,
    jobStatus: job.status,
    job: {
      id: job.id,
      status: job.status,
      errorMessage: job.errorMessage,
      completedAt: job.completedAt?.toISOString() ?? null,
    },
  };
}

export async function enqueueVoicePreview(input: {
  voiceId: string;
  userId: string;
  role: string;
  body: VoicePreviewInput;
}) {
  const voice = await requireOwnedVoice(input.voiceId, input.userId, input.role);
  if (voice.status !== "READY" || !voice.providerVoiceId) {
    throw badRequest(
      "Voice must be READY with a provider voice id before preview (select a built-in OpenAI voice or complete training).",
    );
  }
  const { resolveSpeechProviderForVoice } = await import(
    "../../services/ai/registry.js"
  );
  const speechProvider = resolveSpeechProviderForVoice(voice);
  if (speechProvider.key === "openai") {
    try {
      assertSpeechVoiceCompatibleWithProvider(voice.providerVoiceId);
    } catch (err) {
      if (err instanceof AIProviderError && err.code === "VALIDATION_ERROR") {
        throw badRequest(err.message);
      }
      throw err;
    }
  } else if (!speechProvider.isConfigured()) {
    throw badRequest(
      "Speech provider not configured. Set AI_DEFAULT_SPEECH_PROVIDER=openvoice|elevenlabs|openai.",
    );
  }

  const cost = env().CREDIT_COST_VOICE_PREVIEW;
  const referenceId = `voice-preview:${voice.id}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId: input.userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Voice preview",
      referenceId,
      metadata: { feature: "voice_preview", voiceId: voice.id },
    });
  }

  const settings =
    input.body.settings ??
    VoiceQualityControlsSchema.safeParse(readMeta(voice.metadata).preferredSettings)
      .data;

  const job = await enqueueJob({
    userId: input.userId,
    type: "VOICE_PREVIEW",
    resourceType: "VoiceProfile",
    resourceId: voice.id,
    payload: {
      voiceProfileId: voice.id,
      text: input.body.text,
      providerVoiceId: voice.providerVoiceId,
      debitTransactionId: debit?.transaction.id ?? null,
      creditCost: cost,
      settings: settings ?? null,
    },
  });

  return { jobId: job.id, status: job.status };
}

export async function processVoiceTrainingJob(payload: {
  voiceProfileId: string;
  trainingJobId: string;
  sampleStorageKey: string;
  debitTransactionId?: string | null;
  creditCost?: number;
}) {
  const registry = getAIRegistry();
  await prisma.voiceTrainingJob.update({
    where: { id: payload.trainingJobId },
    data: { status: "UPLOADING", startedAt: new Date() },
  });

  try {
    await prisma.voiceTrainingJob.update({
      where: { id: payload.trainingJobId },
      data: { status: "PROCESSING" },
    });

    const result = await registry.voiceTraining.trainVoice({
      sampleStorageKey: payload.sampleStorageKey,
      label: payload.voiceProfileId,
    });

    await prisma.voiceTrainingJob.update({
      where: { id: payload.trainingJobId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        providerJobId: result.voiceId,
      },
    });
    await prisma.voiceProfile.update({
      where: { id: payload.voiceProfileId },
      data: {
        status: "READY",
        providerVoiceId: result.voiceId,
        providerKey: registry.voiceTraining.key,
        lastTrainedAt: new Date(),
      },
    });
    return { voiceId: result.voiceId };
  } catch (err) {
    const message =
      err instanceof AIProviderError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Training failed";
    await prisma.voiceTrainingJob.update({
      where: { id: payload.trainingJobId },
      data: { status: "FAILED", errorMessage: message, completedAt: new Date() },
    });
    await prisma.voiceProfile.update({
      where: { id: payload.voiceProfileId },
      data: { status: "FAILED" },
    });

    const voice = await prisma.voiceProfile.findUnique({
      where: { id: payload.voiceProfileId },
    });
    if (
      voice &&
      payload.debitTransactionId &&
      (payload.creditCost ?? 0) > 0
    ) {
      await applyCreditTransaction({
        userId: voice.userId,
        type: "REFUND",
        amount: payload.creditCost!,
        description: "Refund: voice training failed",
        referenceId: `refund:${payload.debitTransactionId}`,
        metadata: { refundOf: payload.debitTransactionId },
      });
    }
    throw err;
  }
}

export async function processVoicePreviewJob(payload: {
  voiceProfileId: string;
  text: string;
  providerVoiceId: string;
  debitTransactionId?: string | null;
  creditCost?: number;
  userId: string;
  settings?: VoiceQualityControls;
}) {
  const voice = await prisma.voiceProfile.findUnique({
    where: { id: payload.voiceProfileId },
  });
  const { resolveSpeechProviderForVoice } = await import(
    "../../services/ai/registry.js"
  );
  const speechProvider = resolveSpeechProviderForVoice({
    providerKey: voice?.providerKey ?? getAIRegistry().speech.key,
    metadata: voice?.metadata,
  });
  try {
    if (!speechProvider.isConfigured()) {
      throw new AIProviderError(
        "NOT_CONFIGURED",
        "Speech provider not configured. Set AI_DEFAULT_SPEECH_PROVIDER=openvoice|elevenlabs|openai (openvoice for free local personal voice).",
      );
    }
    // OpenAI compatibility check only applies when speech provider is OpenAI.
    if (speechProvider.key === "openai") {
      assertSpeechVoiceCompatibleWithProvider(payload.providerVoiceId);
    }
    const settings = payload.settings as VoiceQualityControls | undefined;
    const { resolveSpeechDelivery } = await import("@aas/shared");
    const delivery = resolveSpeechDelivery(settings);
    const speech = await speechProvider.generateSpeech({
      text: payload.text,
      voiceId: payload.providerVoiceId,
      speakingSpeed: delivery.speakingSpeed,
      pitch: delivery.pitch,
      stability: settings?.stability,
      similarityBoost: settings?.clarity,
      style: settings?.style,
      tone: settings?.tone,
    });
    const storage = createStorageProvider();
    const audioExt = extensionForMime(speech.mimeType, "audio");
    const key = `users/${payload.userId}/voices/${payload.voiceProfileId}/preview-${randomUUID()}.${audioExt}`;
    const stored = await storage.putObject({
      key,
      body: speech.bytes,
      mimeType: speech.mimeType,
    });
    const asset = await prisma.generatedAsset.create({
      data: {
        userId: payload.userId,
        kind: "AUDIO",
        status: "READY",
        storageKey: stored.key,
        mimeType: stored.mimeType,
        byteSize: stored.byteSize,
        checksum: stored.checksum,
        providerKey: speechProvider.key,
        creditTransactionId: payload.debitTransactionId ?? null,
        metadata: { purpose: "voice_preview" },
      },
    });
    await prisma.voiceProfile.update({
      where: { id: payload.voiceProfileId },
      data: { previewAssetId: asset.id },
    });
    return { assetId: asset.id, url: `/api/uploads/${asset.id}` };
  } catch (err) {
    if (payload.debitTransactionId && (payload.creditCost ?? 0) > 0) {
      await applyCreditTransaction({
        userId: payload.userId,
        type: "REFUND",
        amount: payload.creditCost!,
        description: "Refund: voice preview failed",
        referenceId: `refund:${payload.debitTransactionId}`,
        metadata: { refundOf: payload.debitTransactionId },
      });
    }
    throw err;
  }
}
