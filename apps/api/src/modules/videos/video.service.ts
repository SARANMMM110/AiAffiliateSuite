import { randomUUID } from "node:crypto";
import type {
  CreateVideoProjectInput,
  ReorderScenesInput,
  UpdateVideoProjectInput,
  UpdateVideoSceneInput,
} from "@aas/shared";
import { VoiceQualityControlsSchema } from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { requireOpenAIApiKeyForProvider } from "../../services/ai/byok.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { AIProviderError } from "../../services/ai/types.js";
import { enqueueJob } from "../../services/jobs/job.service.js";
import { absoluteSignedMediaUrl } from "../../services/media/signed-url.js";
import { measureAudioDurationSec } from "../../services/rendering/audio-duration.js";
import { extensionForMime } from "../../services/rendering/media-extensions.js";
import { createVideoRenderer } from "../../services/rendering/index.js";
import { createStorageProvider } from "../../services/storage/index.js";
import {
  badRequest,
  forbidden,
  notFound,
} from "../../utils/errors.js";
import { assertSafePublicHttpUrl } from "../../utils/ssrf.js";
import { applyCreditTransaction } from "../credits/credit.service.js";
import { extractProductFromUrl } from "../pages/product-extract.js";
import {
  assertSpeechVoiceCompatibleWithProvider,
  requireReadyPersonalCustomVoice,
} from "../voices/voice.service.js";

async function requireOwnedVideo(
  videoId: string,
  userId: string,
  role: string,
) {
  const video = await prisma.videoProject.findUnique({
    where: { id: videoId },
    include: { scenes: { orderBy: { order: "asc" } } },
  });
  if (!video) throw notFound("Video project not found");
  if (video.userId !== userId && role !== "ADMIN") {
    throw forbidden("You do not own this video project");
  }
  return video;
}

/** Scene must belong to the owned video before debit/enqueue/mutate. */
async function requireOwnedScene(
  videoId: string,
  sceneId: string,
  userId: string,
  role: string,
) {
  const video = await requireOwnedVideo(videoId, userId, role);
  const scene = video.scenes.find((s) => s.id === sceneId);
  if (!scene) throw notFound("Scene not found on this video");
  return { video, scene };
}

function assertSceneBelongsToVideo(
  scene: { videoProjectId: string },
  videoProjectId: string,
) {
  if (scene.videoProjectId !== videoProjectId) {
    throw badRequest("Scene does not belong to this video project");
  }
}

function mapSummary(video: {
  id: string;
  title: string;
  productName: string | null;
  videoType: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  renderAssetId: string | null;
  _count?: { scenes: number };
  scenes?: unknown[];
}) {
  return {
    id: video.id,
    title: video.title,
    productName: video.productName,
    videoType: video.videoType,
    status: video.status,
    sceneCount: video._count?.scenes ?? video.scenes?.length ?? 0,
    createdAt: video.createdAt.toISOString(),
    updatedAt: video.updatedAt.toISOString(),
    hasRender: Boolean(video.renderAssetId),
  };
}

export async function listVideos(userId: string) {
  const items = await prisma.videoProject.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { scenes: true } } },
  });
  return { items: items.map(mapSummary) };
}

export async function getVideo(videoId: string, userId: string, role: string) {
  const video = await requireOwnedVideo(videoId, userId, role);
  return {
    video: {
      ...mapSummary(video),
      productUrl: video.productUrl,
      productSummary: video.productSummary,
      extractionNotes: video.extractionNotes,
      scriptStyle: video.scriptStyle,
      aspectRatio: video.aspectRatio,
      script: video.script,
      voiceProfileId: video.voiceProfileId,
      renderAssetId: video.renderAssetId,
      renderDurationSec: video.renderDurationSec,
      renderWidth: video.renderWidth,
      renderHeight: video.renderHeight,
      scenes: video.scenes.map((s) => ({
        id: s.id,
        order: s.order,
        title: s.title,
        narrationText: s.narrationText,
        imagePrompt: s.imagePrompt,
        imageAssetId: s.imageAssetId,
        audioAssetId: s.audioAssetId,
        referenceAssetId: s.referenceAssetId,
        durationSec: s.durationSec,
      })),
    },
  };
}

const BLANK_VIDEO_PLACEHOLDER_URL = "https://example.com/blank-video";

export async function createVideo(userId: string, input: CreateVideoProjectInput) {
  const { assertWithinQuota } = await import("../plans/plan-limits.js");
  await assertWithinQuota(userId, "videos");

  const voice = await requireReadyPersonalCustomVoice(
    userId,
    input.voiceProfileId,
  );

  const blank = input.blank === true;
  const sceneCount = blank ? 5 : input.sceneCount;
  const productUrl = blank
    ? BLANK_VIDEO_PLACEHOLDER_URL
    : (input.productUrl ?? "").trim();

  if (!blank) {
    await assertSafePublicHttpUrl(productUrl);
  }

  const video = await prisma.videoProject.create({
    data: {
      userId,
      title: input.title,
      productUrl,
      productName: blank ? "Blank video" : null,
      productSummary: blank
        ? "Blank video — add narration and visuals in the scene editor."
        : null,
      extractionNotes: blank
        ? "Blank video: no product URL extraction or AI script generation."
        : null,
      videoType: input.videoType,
      scriptStyle: input.scriptStyle,
      aspectRatio: input.aspectRatio,
      voiceProfileId: voice.id,
      status: blank ? "SCENES_READY" : "DRAFT",
      scenes: {
        create: Array.from({ length: sceneCount }, (_, i) => ({
          order: i,
          title: `Scene ${i + 1}`,
          narrationText: "",
          imagePrompt: "",
        })),
      },
    },
    include: { scenes: true, _count: { select: { scenes: true } } },
  });

  return { video: mapSummary(video) };
}

export async function updateVideo(
  videoId: string,
  userId: string,
  role: string,
  input: UpdateVideoProjectInput,
) {
  await requireOwnedVideo(videoId, userId, role);
  if (input.voiceProfileId !== undefined) {
    if (input.voiceProfileId === null) {
      throw badRequest(
        "Video Studio requires a READY personal custom voice. Voice cannot be cleared.",
      );
    }
    await requireReadyPersonalCustomVoice(userId, input.voiceProfileId);
  }
  const video = await prisma.videoProject.update({
    where: { id: videoId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.videoType !== undefined ? { videoType: input.videoType } : {}),
      ...(input.scriptStyle !== undefined
        ? { scriptStyle: input.scriptStyle }
        : {}),
      ...(input.voiceProfileId !== undefined
        ? { voiceProfileId: input.voiceProfileId }
        : {}),
      ...(input.script !== undefined ? { script: input.script } : {}),
      ...(input.productSummary !== undefined
        ? { productSummary: input.productSummary }
        : {}),
      ...(input.productName !== undefined
        ? { productName: input.productName }
        : {}),
    },
    include: { _count: { select: { scenes: true } } },
  });
  return { video: mapSummary(video) };
}

export async function deleteVideo(videoId: string, userId: string, role: string) {
  await requireOwnedVideo(videoId, userId, role);
  await prisma.videoProject.delete({ where: { id: videoId } });
  return { deleted: true as const };
}

export async function duplicateVideo(
  videoId: string,
  userId: string,
  role: string,
) {
  const source = await requireOwnedVideo(videoId, userId, role);
  const copy = await prisma.videoProject.create({
    data: {
      userId,
      title: `${source.title} (Copy)`,
      productUrl: source.productUrl,
      productName: source.productName,
      productSummary: source.productSummary,
      extractionNotes: source.extractionNotes,
      videoType: source.videoType,
      scriptStyle: source.scriptStyle,
      aspectRatio: source.aspectRatio,
      script: source.script,
      voiceProfileId: source.voiceProfileId,
      status: "DRAFT",
      scenes: {
        create: source.scenes.map((s) => ({
          order: s.order,
          title: s.title,
          narrationText: s.narrationText,
          imagePrompt: s.imagePrompt,
        })),
      },
    },
    include: { _count: { select: { scenes: true } } },
  });
  return { video: mapSummary(copy) };
}

export async function enqueueAnalyze(
  videoId: string,
  userId: string,
  role: string,
) {
  await requireOwnedVideo(videoId, userId, role);
  await prisma.videoProject.update({
    where: { id: videoId },
    data: { status: "ANALYZING" },
  });
  const job = await enqueueJob({
    userId,
    type: "PRODUCT_ANALYSIS",
    resourceType: "VideoProject",
    resourceId: videoId,
    idempotencyKey: `video-analyze:${videoId}`,
    payload: { videoProjectId: videoId },
  });
  return { jobId: job.id, status: job.status };
}

export async function enqueueScript(
  videoId: string,
  userId: string,
  role: string,
) {
  await requireOwnedVideo(videoId, userId, role);
  const idempotencyKey = `video-script:${videoId}`;
  const existing = await prisma.backgroundJob.findUnique({
    where: { idempotencyKey },
  });
  if (existing && (existing.status === "QUEUED" || existing.status === "RUNNING")) {
    return { jobId: existing.id, status: existing.status };
  }

  const cost = env().CREDIT_COST_VIDEO_SCRIPT;
  const referenceId = `video-script:${videoId}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Video script generation",
      referenceId,
      metadata: { feature: "video_script", videoId },
    });
  }
  const job = await enqueueJob({
    userId,
    type: "SCRIPT_GENERATION",
    resourceType: "VideoProject",
    resourceId: videoId,
    idempotencyKey,
    payload: {
      videoProjectId: videoId,
      debitTransactionId: debit?.transaction.id ?? null,
      creditCost: cost,
    },
  });
  return { jobId: job.id, status: job.status };
}

export async function updateScene(
  videoId: string,
  sceneId: string,
  userId: string,
  role: string,
  input: UpdateVideoSceneInput,
) {
  await requireOwnedVideo(videoId, userId, role);
  const scene = await prisma.videoScene.findFirst({
    where: { id: sceneId, videoProjectId: videoId },
  });
  if (!scene) throw notFound("Scene not found");
  const updated = await prisma.videoScene.update({
    where: { id: sceneId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.narrationText !== undefined
        ? { narrationText: input.narrationText }
        : {}),
      ...(input.imagePrompt !== undefined
        ? { imagePrompt: input.imagePrompt }
        : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
    },
  });
  return { scene: updated };
}

export async function deleteScene(
  videoId: string,
  sceneId: string,
  userId: string,
  role: string,
) {
  const { video } = await requireOwnedScene(videoId, sceneId, userId, role);
  if (video.scenes.length <= 1) {
    throw badRequest("At least one scene is required");
  }
  await prisma.videoScene.delete({ where: { id: sceneId } });
  const remaining = await prisma.videoScene.findMany({
    where: { videoProjectId: videoId },
    orderBy: { order: "asc" },
  });
  for (const [index, scene] of remaining.entries()) {
    await prisma.videoScene.update({
      where: { id: scene.id },
      data: { order: index },
    });
  }
  return { deleted: true as const };
}

export async function addScene(videoId: string, userId: string, role: string) {
  const video = await requireOwnedVideo(videoId, userId, role);
  if (video.scenes.length >= 12) throw badRequest("Maximum 12 scenes");
  const scene = await prisma.videoScene.create({
    data: {
      videoProjectId: videoId,
      order: video.scenes.length,
      title: `Scene ${video.scenes.length + 1}`,
      narrationText: "",
      imagePrompt: "",
    },
  });
  return { scene };
}

export async function reorderScenes(
  videoId: string,
  userId: string,
  role: string,
  input: ReorderScenesInput,
) {
  const video = await requireOwnedVideo(videoId, userId, role);
  const ids = new Set(video.scenes.map((s) => s.id));
  if (
    input.sceneIds.length !== video.scenes.length ||
    input.sceneIds.some((id) => !ids.has(id))
  ) {
    throw badRequest("sceneIds must include every scene exactly once");
  }
  for (const [index, id] of input.sceneIds.entries()) {
    await prisma.videoScene.update({
      where: { id },
      data: { order: index },
    });
  }
  return getVideo(videoId, userId, role);
}

export async function enqueueSceneImage(
  videoId: string,
  sceneId: string,
  userId: string,
  role: string,
) {
  await requireOwnedScene(videoId, sceneId, userId, role);
  const idempotencyKey = `scene-image:${videoId}:${sceneId}`;
  const existing = await prisma.backgroundJob.findUnique({
    where: { idempotencyKey },
  });
  if (existing && (existing.status === "QUEUED" || existing.status === "RUNNING")) {
    return { jobId: existing.id, status: existing.status };
  }

  const cost = env().CREDIT_COST_SCENE_IMAGE;
  const referenceId = `scene-image:${sceneId}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Scene image generation",
      referenceId,
      metadata: { feature: "scene_image", videoId, sceneId },
    });
  }
  const job = await enqueueJob({
    userId,
    type: "SCENE_IMAGE",
    resourceType: "VideoScene",
    resourceId: sceneId,
    idempotencyKey,
    payload: {
      videoProjectId: videoId,
      sceneId,
      debitTransactionId: debit?.transaction.id ?? null,
      creditCost: cost,
    },
  });
  return { jobId: job.id, status: job.status };
}

export async function enqueueSceneAudio(
  videoId: string,
  sceneId: string,
  userId: string,
  role: string,
) {
  const video = await requireOwnedVideo(videoId, userId, role);
  await requireOwnedScene(videoId, sceneId, userId, role);
  await requireReadyPersonalCustomVoice(userId, video.voiceProfileId);
  const idempotencyKey = `scene-audio:${videoId}:${sceneId}`;
  const existing = await prisma.backgroundJob.findUnique({
    where: { idempotencyKey },
  });
  if (existing && (existing.status === "QUEUED" || existing.status === "RUNNING")) {
    return { jobId: existing.id, status: existing.status };
  }

  const cost = env().CREDIT_COST_SCENE_AUDIO;
  const referenceId = `scene-audio:${sceneId}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Scene audio generation",
      referenceId,
      metadata: { feature: "scene_audio", videoId, sceneId },
    });
  }
  const job = await enqueueJob({
    userId,
    type: "SCENE_AUDIO",
    resourceType: "VideoScene",
    resourceId: sceneId,
    idempotencyKey,
    payload: {
      videoProjectId: videoId,
      sceneId,
      debitTransactionId: debit?.transaction.id ?? null,
      creditCost: cost,
    },
  });
  return { jobId: job.id, status: job.status };
}

export async function enqueueGenerateAll(
  videoId: string,
  userId: string,
  role: string,
) {
  const video = await requireOwnedVideo(videoId, userId, role);
  await requireReadyPersonalCustomVoice(userId, video.voiceProfileId);
  await prisma.videoProject.update({
    where: { id: videoId },
    data: { status: "GENERATING_ASSETS" },
  });
  const job = await enqueueJob({
    userId,
    type: "BATCH_SCENE_ASSETS",
    resourceType: "VideoProject",
    resourceId: videoId,
    idempotencyKey: `batch-scene-assets:${videoId}`,
    payload: {
      videoProjectId: videoId,
      sceneIds: video.scenes.map((s) => s.id),
    },
  });
  return { jobId: job.id, status: job.status, totalScenes: video.scenes.length };
}

export async function enqueueRender(
  videoId: string,
  userId: string,
  role: string,
) {
  const video = await requireOwnedVideo(videoId, userId, role);
  const missing = video.scenes.filter((s) => !s.imageAssetId || !s.audioAssetId);
  if (missing.length) {
    throw badRequest(
      `All scenes need image and audio before render (${missing.length} incomplete)`,
    );
  }

  const idempotencyKey = `video-render:${videoId}`;
  const existing = await prisma.backgroundJob.findUnique({
    where: { idempotencyKey },
  });
  if (existing && (existing.status === "QUEUED" || existing.status === "RUNNING")) {
    const payload = (existing.payload ?? {}) as { renderId?: string };
    return {
      jobId: existing.id,
      renderId: payload.renderId ?? null,
      status: existing.status,
    };
  }

  const cost = env().CREDIT_COST_VIDEO_RENDER;
  const referenceId = `video-render:${videoId}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Video render",
      referenceId,
      metadata: { feature: "video_render", videoId },
    });
  }

  const render = await prisma.videoRender.create({
    data: {
      videoProjectId: videoId,
      status: "QUEUED",
      rendererKey: env().VIDEO_RENDERER,
      creditTransactionId: debit?.transaction.id,
    },
  });

  await prisma.videoProject.update({
    where: { id: videoId },
    data: { status: "RENDERING" },
  });

  const job = await enqueueJob({
    userId,
    type: "VIDEO_RENDER",
    resourceType: "VideoProject",
    resourceId: videoId,
    idempotencyKey,
    payload: {
      videoProjectId: videoId,
      renderId: render.id,
      debitTransactionId: debit?.transaction.id ?? null,
      creditCost: cost,
    },
  });

  await prisma.videoRender.update({
    where: { id: render.id },
    data: { backgroundJobId: job.id },
  });

  return { jobId: job.id, renderId: render.id, status: job.status };
}

export async function processProductAnalysis(videoProjectId: string) {
  const video = await prisma.videoProject.findUniqueOrThrow({
    where: { id: videoProjectId },
  });
  await assertSafePublicHttpUrl(video.productUrl);
  const extracted = await extractProductFromUrl(video.productUrl);
  const summaryParts = [
    extracted.title ? `Title: ${extracted.title}` : null,
    `Product URL: ${video.productUrl}`,
    extracted.imageUrl ? `Image: ${extracted.imageUrl}` : null,
    extracted.description
      ? `Product details:\n${extracted.description}`
      : null,
  ].filter(Boolean);

  await prisma.videoProject.update({
    where: { id: videoProjectId },
    data: {
      productName: extracted.title,
      productSummary: summaryParts.join("\n\n") || null,
      extractionNotes: extracted.notes.length
        ? extracted.notes.join(" ")
        : null,
      status: "DRAFT",
    },
  });

  return {
    fetched: extracted.fetched,
    notes: extracted.notes,
    productName: extracted.title,
  };
}

export async function processScriptGeneration(payload: {
  videoProjectId: string;
  debitTransactionId?: string | null;
  creditCost?: number;
}) {
  // Vendor-style: URL → extract → script in one pipeline when summary is missing.
  let video = await prisma.videoProject.findUniqueOrThrow({
    where: { id: payload.videoProjectId },
    include: { scenes: { orderBy: { order: "asc" } } },
  });
  if (!video.productSummary && !video.productName) {
    await processProductAnalysis(payload.videoProjectId);
    video = await prisma.videoProject.findUniqueOrThrow({
      where: { id: payload.videoProjectId },
      include: { scenes: { orderBy: { order: "asc" } } },
    });
  }
  const registry = getAIRegistry();
  try {
    const apiKey = await requireOpenAIApiKeyForProvider(
      video.userId,
      registry.text.key,
      "text",
    );
    if (!apiKey && !registry.text.isConfigured()) {
      throw new AIProviderError(
        "NOT_CONFIGURED",
        "Text provider not configured. Add your OpenAI API key in Settings.",
      );
    }
    if (!video.productSummary && !video.productName) {
      throw new AIProviderError(
        "VALIDATION_ERROR",
        "Could not read the product URL. Paste a public product/landing page URL, or enter a product summary manually, then generate the script.",
      );
    }

    const completion = await registry.text.generateText({
      system:
        "You write factual affiliate video scripts. Never invent prices, testimonials, guarantees, or medical claims. Return JSON only.",
      prompt: [
        "Create a video script with scene narration.",
        `Video type: ${video.videoType}`,
        `Style: ${video.scriptStyle}`,
        `Scene count: ${video.scenes.length}`,
        `Product summary:\n${video.productSummary ?? video.productName}`,
        'Return JSON: { "script": string, "scenes": [{ "title": string, "narration": string, "imagePrompt": string }] }',
      ].join("\n"),
      maxTokens: 2000,
      apiKey,
    });

    let parsed: {
      script?: string;
      scenes?: Array<{ title?: string; narration?: string; imagePrompt?: string }>;
    } = {};
    try {
      parsed = JSON.parse(completion.text) as typeof parsed;
    } catch {
      parsed = { script: completion.text, scenes: [] };
    }

    for (const [index, scene] of video.scenes.entries()) {
      const generated = parsed.scenes?.[index];
      const fallbackNarration =
        scene.narrationText.trim() ||
        `Scene ${index + 1}: review listing details for ${video.productName ?? video.title} before publishing.`;
      await prisma.videoScene.update({
        where: { id: scene.id },
        data: {
          title: generated?.title?.slice(0, 160) || scene.title,
          narrationText:
            generated?.narration?.slice(0, 5000) || fallbackNarration,
          imagePrompt:
            generated?.imagePrompt?.slice(0, 2000) ||
            scene.imagePrompt ||
            `Promotional still for ${video.productName ?? video.title}`,
        },
      });
    }

    await prisma.videoProject.update({
      where: { id: video.id },
      data: {
        script: parsed.script ?? completion.text,
        status: "SCRIPT_READY",
      },
    });

    return { scriptLength: (parsed.script ?? completion.text).length };
  } catch (err) {
    if (payload.debitTransactionId && (payload.creditCost ?? 0) > 0) {
      await applyCreditTransaction({
        userId: video.userId,
        type: "REFUND",
        amount: payload.creditCost!,
        description: "Refund: video script failed",
        referenceId: `refund:${payload.debitTransactionId}`,
        metadata: { refundOf: payload.debitTransactionId },
      });
    }
    await prisma.videoProject.update({
      where: { id: video.id },
      data: { status: "FAILED" },
    });
    throw err;
  }
}

export async function processSceneImage(payload: {
  videoProjectId: string;
  sceneId: string;
  debitTransactionId?: string | null;
  creditCost?: number;
}) {
  const scene = await prisma.videoScene.findUniqueOrThrow({
    where: { id: payload.sceneId },
  });
  assertSceneBelongsToVideo(scene, payload.videoProjectId);
  const video = await prisma.videoProject.findUniqueOrThrow({
    where: { id: payload.videoProjectId },
  });
  const registry = getAIRegistry();
  try {
    const apiKey = await requireOpenAIApiKeyForProvider(
      video.userId,
      registry.image.key,
      "image",
    );
    if (!apiKey && !registry.image.isConfigured()) {
      throw new AIProviderError(
        "NOT_CONFIGURED",
        "Image provider not configured. Add your OpenAI API key in Settings (or configure fal on the server).",
      );
    }
    const prompt =
      scene.imagePrompt ||
      `Product promotional still for: ${video.productName ?? video.title}`;
    const image = await registry.image.generateImage({
      prompt,
      width: 1280,
      height: 720,
      apiKey,
    });
    const storage = createStorageProvider();
    const imageExt = extensionForMime(image.mimeType, "image");
    const key = `users/${video.userId}/videos/${video.id}/scenes/${scene.id}-image.${imageExt}`;
    const stored = await storage.putObject({
      key,
      body: image.bytes,
      mimeType: image.mimeType,
    });
    const asset = await prisma.generatedAsset.create({
      data: {
        userId: video.userId,
        kind: "IMAGE",
        status: "READY",
        storageKey: stored.key,
        mimeType: stored.mimeType,
        byteSize: stored.byteSize,
        checksum: stored.checksum,
        providerKey: registry.image.key,
        creditTransactionId: payload.debitTransactionId ?? null,
        metadata: { purpose: "scene_image", sceneId: scene.id },
      },
    });
    await prisma.videoScene.update({
      where: { id: scene.id },
      data: { imageAssetId: asset.id },
    });
    return { assetId: asset.id };
  } catch (err) {
    if (payload.debitTransactionId && (payload.creditCost ?? 0) > 0) {
      await applyCreditTransaction({
        userId: video.userId,
        type: "REFUND",
        amount: payload.creditCost!,
        description: "Refund: scene image failed",
        referenceId: `refund:${payload.debitTransactionId}`,
        metadata: { refundOf: payload.debitTransactionId },
      });
    }
    throw err;
  }
}

export async function processSceneAudio(payload: {
  videoProjectId: string;
  sceneId: string;
  debitTransactionId?: string | null;
  creditCost?: number;
}) {
  const scene = await prisma.videoScene.findUniqueOrThrow({
    where: { id: payload.sceneId },
  });
  assertSceneBelongsToVideo(scene, payload.videoProjectId);
  const video = await prisma.videoProject.findUniqueOrThrow({
    where: { id: payload.videoProjectId },
  });
  const registry = getAIRegistry();
  try {
    if (!registry.speech.isConfigured()) {
      throw new AIProviderError(
        "NOT_CONFIGURED",
        "Speech provider not configured. Set AI_DEFAULT_SPEECH_PROVIDER=openvoice|elevenlabs|openai (openvoice for free local personal voice).",
      );
    }
    const text = scene.narrationText.trim();
    if (!text) {
      throw new AIProviderError("VALIDATION_ERROR", "Scene narration is empty");
    }

    const personalVoice = await requireReadyPersonalCustomVoice(
      video.userId,
      video.voiceProfileId,
    );
    const voiceId = personalVoice.providerVoiceId!;

    // OpenAI speech only accepts built-in catalog ids — personal custom voices
    // must use a compatible speech provider (openvoice / test / ElevenLabs).
    assertSpeechVoiceCompatibleWithProvider(voiceId);

    const preferred = VoiceQualityControlsSchema.safeParse(
      personalVoice.metadata &&
        typeof personalVoice.metadata === "object" &&
        (personalVoice.metadata as { preferredSettings?: unknown })
          .preferredSettings,
    );
    const settings = preferred.success ? preferred.data : undefined;
    const { resolveSpeechDelivery } = await import("@aas/shared");
    const delivery = resolveSpeechDelivery(settings);

    const speech = await registry.speech.generateSpeech({
      text,
      voiceId,
      speakingSpeed: delivery.speakingSpeed,
      pitch: delivery.pitch,
      stability: settings?.stability,
      similarityBoost: settings?.clarity,
      style: settings?.style,
      tone: settings?.tone,
    });

    let durationSec: number;
    try {
      durationSec = await measureAudioDurationSec(
        speech.bytes,
        speech.mimeType,
      );
    } catch (err) {
      throw new AIProviderError(
        "PROVIDER_ERROR",
        err instanceof Error
          ? err.message
          : "Unable to measure generated audio duration",
      );
    }

    const storage = createStorageProvider();
    const audioExt = extensionForMime(speech.mimeType, "audio");
    const key = `users/${video.userId}/videos/${video.id}/scenes/${scene.id}-audio.${audioExt}`;
    const stored = await storage.putObject({
      key,
      body: speech.bytes,
      mimeType: speech.mimeType,
    });
    const asset = await prisma.generatedAsset.create({
      data: {
        userId: video.userId,
        kind: "AUDIO",
        status: "READY",
        storageKey: stored.key,
        mimeType: stored.mimeType,
        byteSize: stored.byteSize,
        checksum: stored.checksum,
        providerKey: registry.speech.key,
        creditTransactionId: payload.debitTransactionId ?? null,
        metadata: { purpose: "scene_audio", sceneId: scene.id },
      },
    });
    await prisma.videoScene.update({
      where: { id: scene.id },
      data: { audioAssetId: asset.id, durationSec },
    });
    return { assetId: asset.id, durationSec };
  } catch (err) {
    if (payload.debitTransactionId && (payload.creditCost ?? 0) > 0) {
      await applyCreditTransaction({
        userId: video.userId,
        type: "REFUND",
        amount: payload.creditCost!,
        description: "Refund: scene audio failed",
        referenceId: `refund:${payload.debitTransactionId}`,
        metadata: { refundOf: payload.debitTransactionId },
      });
    }
    throw err;
  }
}

export async function processBatchSceneAssets(
  payload: { videoProjectId: string; sceneIds: string[] },
  onProgress?: (progress: number) => Promise<void>,
) {
  const video = await prisma.videoProject.findUniqueOrThrow({
    where: { id: payload.videoProjectId },
  });
  let completed = 0;
  const failures: string[] = [];
  const total = payload.sceneIds.length * 2;

  for (const sceneId of payload.sceneIds) {
    try {
      const cost = env().CREDIT_COST_SCENE_IMAGE;
      let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null =
        null;
      if (cost > 0) {
        debit = await applyCreditTransaction({
          userId: video.userId,
          type: "AI_GENERATION",
          amount: -cost,
          description: "Batch scene image",
          referenceId: `batch-image:${sceneId}:${randomUUID()}`,
        });
      }
      await processSceneImage({
        videoProjectId: video.id,
        sceneId,
        debitTransactionId: debit?.transaction.id ?? null,
        creditCost: cost,
      });
    } catch (err) {
      failures.push(
        `image:${sceneId}:${err instanceof Error ? err.message : "failed"}`,
      );
    }
    completed += 1;
    await onProgress?.((completed / total) * 100);

    try {
      const cost = env().CREDIT_COST_SCENE_AUDIO;
      let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null =
        null;
      if (cost > 0) {
        debit = await applyCreditTransaction({
          userId: video.userId,
          type: "AI_GENERATION",
          amount: -cost,
          description: "Batch scene audio",
          referenceId: `batch-audio:${sceneId}:${randomUUID()}`,
        });
      }
      await processSceneAudio({
        videoProjectId: video.id,
        sceneId,
        debitTransactionId: debit?.transaction.id ?? null,
        creditCost: cost,
      });
    } catch (err) {
      failures.push(
        `audio:${sceneId}:${err instanceof Error ? err.message : "failed"}`,
      );
    }
    completed += 1;
    await onProgress?.((completed / total) * 100);
  }

  const scenes = await prisma.videoScene.findMany({
    where: { videoProjectId: video.id },
  });
  const ready = scenes.every((s) => s.imageAssetId && s.audioAssetId);
  await prisma.videoProject.update({
    where: { id: video.id },
    data: {
      status: ready
        ? "READY_TO_RENDER"
        : failures.length
          ? "GENERATING_ASSETS"
          : "SCENES_READY",
    },
  });

  return {
    failures,
    completedImages: scenes.filter((s) => s.imageAssetId).length,
    completedAudio: scenes.filter((s) => s.audioAssetId).length,
    totalScenes: scenes.length,
  };
}

export async function processVideoRender(payload: {
  videoProjectId: string;
  renderId: string;
  debitTransactionId?: string | null;
  creditCost?: number;
}) {
  const video = await prisma.videoProject.findUniqueOrThrow({
    where: { id: payload.videoProjectId },
    include: { scenes: { orderBy: { order: "asc" } } },
  });
  const renderer = createVideoRenderer();
  const storage = createStorageProvider();

  try {
    if (!renderer.isConfigured()) {
      throw new Error(
        "Video renderer is not configured. Set VIDEO_RENDERER=ffmpeg|creatomate with required credentials/binary.",
      );
    }

    const scenes = [];
    const sceneAssetUrls: Array<{ imageUrl: string; audioUrl: string }> = [];
    for (const scene of video.scenes) {
      if (!scene.imageAssetId || !scene.audioAssetId) {
        throw new Error("Incomplete scene assets");
      }
      const imageAsset = await prisma.generatedAsset.findUniqueOrThrow({
        where: { id: scene.imageAssetId },
      });
      const audioAsset = await prisma.generatedAsset.findUniqueOrThrow({
        where: { id: scene.audioAssetId },
      });
      scenes.push({
        order: scene.order,
        imageBytes: await storage.getObject(imageAsset.storageKey),
        audioBytes: await storage.getObject(audioAsset.storageKey),
        imageMimeType: imageAsset.mimeType,
        audioMimeType: audioAsset.mimeType,
      });
      sceneAssetUrls.push({
        imageUrl: absoluteSignedMediaUrl(imageAsset.id),
        audioUrl: absoluteSignedMediaUrl(audioAsset.id),
      });
    }

    const rendered = await renderer.render({
      scenes,
      width: 1280,
      height: 720,
      title: video.title,
      sceneAssetUrls,
    });

    const key = `users/${video.userId}/videos/${video.id}/render-${randomUUID()}.mp4`;
    const stored = await storage.putObject({
      key,
      body: rendered.bytes,
      mimeType: rendered.mimeType,
    });
    const asset = await prisma.generatedAsset.create({
      data: {
        userId: video.userId,
        kind: "VIDEO",
        status: "READY",
        storageKey: stored.key,
        mimeType: stored.mimeType,
        byteSize: stored.byteSize,
        checksum: stored.checksum,
        providerKey: rendered.rendererKey,
        creditTransactionId: payload.debitTransactionId ?? null,
        metadata: { purpose: "video_render" },
      },
    });

    await prisma.videoRender.update({
      where: { id: payload.renderId },
      data: {
        status: "SUCCEEDED",
        outputAssetId: asset.id,
        width: rendered.width,
        height: rendered.height,
        durationSec: rendered.durationSec,
        rendererKey: rendered.rendererKey,
      },
    });
    await prisma.videoProject.update({
      where: { id: video.id },
      data: {
        status: "COMPLETED",
        renderAssetId: asset.id,
        renderDurationSec: rendered.durationSec,
        renderWidth: rendered.width,
        renderHeight: rendered.height,
      },
    });

    return { assetId: asset.id, url: `/api/uploads/${asset.id}` };
  } catch (err) {
    await prisma.videoRender.update({
      where: { id: payload.renderId },
      data: {
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "Render failed",
      },
    });
    await prisma.videoProject.update({
      where: { id: video.id },
      data: { status: "FAILED" },
    });
    if (payload.debitTransactionId && (payload.creditCost ?? 0) > 0) {
      await applyCreditTransaction({
        userId: video.userId,
        type: "REFUND",
        amount: payload.creditCost!,
        description: "Refund: video render failed",
        referenceId: `refund:${payload.debitTransactionId}`,
        metadata: { refundOf: payload.debitTransactionId },
      });
    }
    throw err;
  }
}
