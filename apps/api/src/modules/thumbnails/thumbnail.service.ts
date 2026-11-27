import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import {
  MAX_THUMBNAIL_DIMENSION,
  MAX_THUMBNAIL_PIXELS,
  THUMBNAIL_PRESETS,
  ThumbnailDesignSchema,
  type CreateThumbnailInput,
  type ThumbnailAiGenerateInput,
  type ThumbnailDesign,
  type ThumbnailListQuery,
  type UpdateThumbnailInput,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { requireOpenAIApiKeyForProvider } from "../../services/ai/byok.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { AIProviderError } from "../../services/ai/types.js";
import { extensionForMime } from "../../services/rendering/media-extensions.js";
import { createStorageProvider } from "../../services/storage/index.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { applyCreditTransaction } from "../credits/credit.service.js";
import {
  blankDesign,
  ensureSystemTemplates,
  scaleDesign,
} from "./thumbnail-templates.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Max export upload size (bytes). */
export const MAX_THUMBNAIL_EXPORT_BYTES = 10 * 1024 * 1024;
const EXPORT_MIMES = new Set(["image/png", "image/jpeg"]);

type ThumbnailRow = Awaited<ReturnType<typeof prisma.thumbnail.findUniqueOrThrow>>;

/* -------------------------------------------------------------------------- */
/* Mapping                                                                    */
/* -------------------------------------------------------------------------- */

function parseStoredDesign(
  raw: unknown,
  width: number,
  height: number,
): ThumbnailDesign {
  const parsed = ThumbnailDesignSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return blankDesign(width, height);
}

function mapThumbnail(row: ThumbnailRow) {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    width: row.width,
    height: row.height,
    preset: row.preset,
    templateKey: row.templateKey,
    design: parseStoredDesign(row.designJson, row.width, row.height),
    previewUrl: row.previewUrl,
    exportUrl: row.exportUrl,
    exportFormat: row.exportFormat,
    assetId: row.assetId,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapSummary(row: ThumbnailRow) {
  const { design: _design, ...summary } = mapThumbnail(row);
  void _design;
  return summary;
}

function mapTemplate(row: {
  id: string;
  key: string;
  name: string;
  category: string;
  width: number;
  height: number;
  designJson: unknown;
  previewUrl: string | null;
  isSystem: boolean;
}) {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    category: row.category,
    width: row.width,
    height: row.height,
    design: parseStoredDesign(row.designJson, row.width, row.height),
    previewUrl: row.previewUrl,
    isSystem: row.isSystem,
  };
}

/* -------------------------------------------------------------------------- */
/* Validation helpers                                                         */
/* -------------------------------------------------------------------------- */

function isSafeUrl(value: string): boolean {
  if (value.startsWith("/api/") && !value.startsWith("//")) return true;
  if (/^https?:\/\//i.test(value)) return true;
  return /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value);
}

/** Reject script-capable / unknown URL schemes inside editable design JSON. */
function assertSafeDesign(design: ThumbnailDesign): void {
  for (const el of design.elements) {
    if (el.src !== undefined && el.src !== "" && !isSafeUrl(el.src)) {
      throw badRequest(
        `Design element "${el.id}" has an unsupported image source`,
      );
    }
  }
  const ids = new Set<string>();
  for (const el of design.elements) {
    if (ids.has(el.id)) {
      throw badRequest(`Duplicate design element id "${el.id}"`);
    }
    ids.add(el.id);
  }
}

function assertPixelBudget(width: number, height: number): void {
  if (
    width > MAX_THUMBNAIL_DIMENSION ||
    height > MAX_THUMBNAIL_DIMENSION ||
    width * height > MAX_THUMBNAIL_PIXELS
  ) {
    throw badRequest("Thumbnail dimensions exceed safe pixel budget");
  }
}

function presetForDimensions(width: number, height: number): string {
  for (const [key, dims] of Object.entries(THUMBNAIL_PRESETS)) {
    if (dims.width === width && dims.height === height) return key;
  }
  return "custom";
}

/* -------------------------------------------------------------------------- */
/* Ownership                                                                  */
/* -------------------------------------------------------------------------- */

async function requireOwnedThumbnail(
  thumbnailId: string,
  userId: string,
  role: string,
) {
  if (!UUID_RE.test(thumbnailId)) throw notFound("Thumbnail not found");
  const row = await prisma.thumbnail.findUnique({ where: { id: thumbnailId } });
  if (!row) throw notFound("Thumbnail not found");
  if (row.userId !== userId && role !== "ADMIN") {
    throw forbidden("You do not own this thumbnail");
  }
  return row;
}

/* -------------------------------------------------------------------------- */
/* Templates                                                                  */
/* -------------------------------------------------------------------------- */

let templatesEnsured = false;

async function ensureTemplatesOnce(force = false) {
  if (templatesEnsured && !force) return;
  await ensureSystemTemplates();
  templatesEnsured = true;
}

export async function listTemplates(category?: string) {
  await ensureTemplatesOnce();
  const items = await prisma.thumbnailTemplate.findMany({
    where: category ? { category } : undefined,
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  return { items: items.map(mapTemplate) };
}

export async function getTemplate(key: string) {
  await ensureTemplatesOnce();
  let row = await prisma.thumbnailTemplate.findUnique({ where: { key } });
  if (!row) {
    // Table may have been reset since the last ensure; re-seed once.
    await ensureTemplatesOnce(true);
    row = await prisma.thumbnailTemplate.findUnique({ where: { key } });
  }
  if (!row) throw notFound("Thumbnail template not found");
  return mapTemplate(row);
}

export function listPresets() {
  return {
    items: Object.entries(THUMBNAIL_PRESETS).map(([key, v]) => ({
      key,
      ...v,
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* CRUD                                                                       */
/* -------------------------------------------------------------------------- */

export async function listThumbnails(
  userId: string,
  query: ThumbnailListQuery,
) {
  const where: Prisma.ThumbnailWhereInput = {
    userId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.q ? { name: { contains: query.q } } : {}),
    ...(query.campaignId
      ? { campaigns: { some: { id: query.campaignId, userId } } }
      : {}),
  };
  const [total, items] = await Promise.all([
    prisma.thumbnail.count({ where }),
    prisma.thumbnail.findMany({
      where,
      orderBy: { [query.sort]: query.order },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    items: items.map(mapSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function createThumbnail(
  userId: string,
  input: CreateThumbnailInput,
) {
  const { assertFeatureEnabled } = await import("../plans/plan-limits.js");
  await assertFeatureEnabled(userId, "thumbnails", "Thumbnails");

  let design: ThumbnailDesign;
  let width: number;
  let height: number;
  let templateKey: string | null = null;

  const explicitDims = input.width !== undefined || input.height !== undefined;
  const presetDims =
    input.preset && input.preset !== "custom"
      ? THUMBNAIL_PRESETS[input.preset]
      : null;

  if (input.templateKey) {
    const template = await getTemplate(input.templateKey);
    templateKey = template.key;
    // Template dims by default; explicit width/height (or non-default preset) rescale it.
    width = input.width ?? template.width;
    height = input.height ?? template.height;
    if (!explicitDims && presetDims && input.preset !== "youtube") {
      width = presetDims.width;
      height = presetDims.height;
    }
    assertPixelBudget(width, height);
    design = scaleDesign(template.design, width, height);
  } else if (input.design) {
    width = input.width ?? input.design.width;
    height = input.height ?? input.design.height;
    assertPixelBudget(width, height);
    design = { ...structuredClone(input.design), width, height };
  } else {
    const fallback = presetDims ?? THUMBNAIL_PRESETS.youtube;
    width = input.width ?? fallback.width;
    height = input.height ?? fallback.height;
    assertPixelBudget(width, height);
    design = blankDesign(width, height);
  }

  assertSafeDesign(design);

  const row = await prisma.thumbnail.create({
    data: {
      userId,
      name: input.name,
      status: "DRAFT",
      width,
      height,
      preset: presetForDimensions(width, height),
      templateKey,
      designJson: design as unknown as Prisma.InputJsonValue,
    },
  });
  return mapThumbnail(row);
}

export async function getThumbnail(
  thumbnailId: string,
  userId: string,
  role: string,
) {
  return mapThumbnail(await requireOwnedThumbnail(thumbnailId, userId, role));
}

export async function updateThumbnail(
  thumbnailId: string,
  userId: string,
  role: string,
  input: UpdateThumbnailInput,
) {
  const existing = await requireOwnedThumbnail(thumbnailId, userId, role);

  let width = existing.width;
  let height = existing.height;
  if (input.width !== undefined || input.height !== undefined) {
    width = input.width ?? existing.width;
    height = input.height ?? existing.height;
  } else if (input.preset && input.preset !== "custom") {
    width = THUMBNAIL_PRESETS[input.preset].width;
    height = THUMBNAIL_PRESETS[input.preset].height;
  } else if (input.design) {
    width = input.design.width;
    height = input.design.height;
  }
  assertPixelBudget(width, height);
  const dimsChanged = width !== existing.width || height !== existing.height;

  let design: ThumbnailDesign | null = null;
  if (input.design) {
    design = { ...structuredClone(input.design), width, height };
  } else if (dimsChanged) {
    design = scaleDesign(
      parseStoredDesign(existing.designJson, existing.width, existing.height),
      width,
      height,
    );
  }
  if (design) assertSafeDesign(design);

  if (input.previewUrl && !isSafeUrl(input.previewUrl)) {
    throw badRequest("previewUrl must be a relative /api/ path or http(s) URL");
  }
  if (input.status === "COMPLETED" && (dimsChanged || !existing.exportUrl)) {
    throw badRequest(
      dimsChanged
        ? "Re-export the thumbnail after changing its dimensions"
        : "Export the thumbnail before marking it COMPLETED",
    );
  }

  const data: Prisma.ThumbnailUncheckedUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (design) data.designJson = design as unknown as Prisma.InputJsonValue;
  if (dimsChanged) {
    data.width = width;
    data.height = height;
    data.preset = presetForDimensions(width, height);
    // Previous export no longer matches the canvas size.
    data.exportUrl = null;
    data.exportFormat = null;
    data.previewUrl = null;
    data.assetId = null;
  }
  if (input.previewUrl !== undefined) data.previewUrl = input.previewUrl;

  if (input.status !== undefined) {
    data.status = input.status;
  } else if (
    (input.design || dimsChanged) &&
    existing.status === "COMPLETED"
  ) {
    // Edited after export — needs a fresh export.
    data.status = "DRAFT";
  }

  const row = await prisma.thumbnail.update({
    where: { id: existing.id },
    data,
  });  return mapThumbnail(row);
}

export async function duplicateThumbnail(
  thumbnailId: string,
  userId: string,
  role: string,
) {
  const source = await requireOwnedThumbnail(thumbnailId, userId, role);
  const suffix = " (copy)";
  const name = `${source.name.slice(0, 160 - suffix.length)}${suffix}`;
  const row = await prisma.thumbnail.create({
    data: {
      userId,
      name,
      status: "DRAFT",
      width: source.width,
      height: source.height,
      preset: source.preset,
      templateKey: source.templateKey,
      designJson: structuredClone(
        source.designJson,
      ) as unknown as Prisma.InputJsonValue,
      metadata: { duplicatedFrom: source.id },
    },
  });
  return mapThumbnail(row);
}

async function deleteAssetBestEffort(assetId: string | null, userId: string) {
  if (!assetId) return;
  try {
    const asset = await prisma.generatedAsset.findUnique({
      where: { id: assetId },
    });
    if (!asset || asset.userId !== userId || asset.status === "DELETED") return;
    await createStorageProvider().deleteObject(asset.storageKey);
    await prisma.generatedAsset.update({
      where: { id: asset.id },
      data: { status: "DELETED" },
    });
  } catch {
    // Cleanup is best effort; never block the user-facing operation.
  }
}

export async function deleteThumbnail(
  thumbnailId: string,
  userId: string,
  role: string,
) {
  const existing = await requireOwnedThumbnail(thumbnailId, userId, role);
  await prisma.thumbnail.delete({ where: { id: existing.id } });
  await deleteAssetBestEffort(existing.assetId, existing.userId);
  return { deleted: true as const };
}

/* -------------------------------------------------------------------------- */
/* Image inspection (magic bytes)                                             */
/* -------------------------------------------------------------------------- */

export type ImageInfo = {
  format: "png" | "jpeg";
  mimeType: "image/png" | "image/jpeg";
  width: number;
  height: number;
};

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Read format + pixel size from PNG/JPEG headers. Returns null if unsupported/corrupt. */
export function readImageInfo(buf: Buffer): ImageInfo | null {
  if (
    buf.length >= 24 &&
    buf.subarray(0, 8).equals(PNG_SIG) &&
    buf.toString("ascii", 12, 16) === "IHDR"
  ) {
    return {
      format: "png",
      mimeType: "image/png",
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= buf.length) {
      if (buf[offset] !== 0xff) return null;
      let marker = buf[offset + 1]!;
      while (marker === 0xff && offset + 2 < buf.length) {
        offset += 1;
        marker = buf[offset + 1]!;
      }
      offset += 2;
      if (marker === 0xd9) return null; // EOI before any frame header
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (offset + 2 > buf.length) return null;
      const length = buf.readUInt16BE(offset);
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isSof) {
        if (offset + 7 > buf.length) return null;
        return {
          format: "jpeg",
          mimeType: "image/jpeg",
          height: buf.readUInt16BE(offset + 3),
          width: buf.readUInt16BE(offset + 5),
        };
      }
      if (length < 2) return null;
      offset += length;
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Export                                                                     */
/* -------------------------------------------------------------------------- */

export async function exportThumbnail(input: {
  thumbnailId: string;
  userId: string;
  role: string;
  file: { buffer: Buffer; mimetype: string; size: number };
  /** Optional client-declared metadata; must agree with the actual image when given. */
  declared?: { format?: "png" | "jpeg"; width?: number; height?: number };
}) {
  const thumbnail = await requireOwnedThumbnail(
    input.thumbnailId,
    input.userId,
    input.role,
  );
  const { file } = input;

  const mime = file.mimetype.toLowerCase();
  if (!EXPORT_MIMES.has(mime)) {
    throw badRequest("Export must be a PNG or JPEG image");
  }
  if (file.size <= 0 || file.buffer.length <= 0) {
    throw badRequest("Export file is empty");
  }
  if (file.size > MAX_THUMBNAIL_EXPORT_BYTES) {
    throw badRequest("Export file exceeds the 10MB limit");
  }

  const info = readImageInfo(file.buffer);
  if (!info) {
    throw badRequest("Export file is not a valid PNG or JPEG image");
  }
  if (info.mimeType !== mime) {
    throw badRequest(
      `Export content type (${mime}) does not match the image data (${info.mimeType})`,
    );
  }
  if (info.width !== thumbnail.width || info.height !== thumbnail.height) {
    throw badRequest(
      `Export dimensions ${info.width}x${info.height} do not match thumbnail ${thumbnail.width}x${thumbnail.height}`,
    );
  }
  const declared = input.declared;
  if (declared) {
    if (declared.format && declared.format !== info.format) {
      throw badRequest("Declared export format does not match the image data");
    }
    if (
      (declared.width !== undefined && declared.width !== info.width) ||
      (declared.height !== undefined && declared.height !== info.height)
    ) {
      throw badRequest("Declared export dimensions do not match the image data");
    }
  }

  const storage = createStorageProvider();
  const ext = info.format === "png" ? "png" : "jpg";
  const key = `users/${thumbnail.userId}/thumbnails/${thumbnail.id}/export-${randomUUID()}.${ext}`;
  const stored = await storage.putObject({
    key,
    body: file.buffer,
    mimeType: info.mimeType,
  });

  const asset = await prisma.generatedAsset.create({
    data: {
      userId: thumbnail.userId,
      kind: "IMAGE",
      status: "READY",
      storageKey: stored.key,
      mimeType: stored.mimeType,
      byteSize: stored.byteSize,
      checksum: stored.checksum,
      metadata: {
        purpose: "thumbnail_export",
        thumbnailId: thumbnail.id,
        width: info.width,
        height: info.height,
        format: info.format,
      },
    },
  });

  const url = `/api/uploads/${asset.id}`;
  const row = await prisma.thumbnail.update({
    where: { id: thumbnail.id },
    data: {
      assetId: asset.id,
      exportUrl: url,
      previewUrl: url,
      exportFormat: info.format,
      status: "COMPLETED",
    },
  });

  // Replace the previous export object (best effort).
  if (thumbnail.assetId && thumbnail.assetId !== asset.id) {
    await deleteAssetBestEffort(thumbnail.assetId, thumbnail.userId);
  }

  return {
    thumbnail: mapThumbnail(row),
    asset: {
      id: asset.id,
      mimeType: asset.mimeType,
      byteSize: asset.byteSize,
      url,
      width: info.width,
      height: info.height,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* AI assist                                                                  */
/* -------------------------------------------------------------------------- */

const IMAGE_STYLE_NOTES = {
  background:
    "Premium YouTube thumbnail BACKGROUND only — photorealistic or polished cinematic quality, sharp detail, bold high contrast, uncluttered composition with clear empty space for a headline overlay later.",
  concept:
    "Premium complete YouTube thumbnail concept — photorealistic or cinematic quality, clear focal subject, dramatic lighting, strong contrast, room for editable headline overlays.",
  variations:
    "Premium YouTube thumbnail artwork variation — high detail, distinct visual style, space for text overlays.",
} as const;

const VARIATION_STYLES = [
  "vibrant gradient style with glossy highlights",
  "dark moody cinematic lighting",
  "bright minimal flat illustration",
  "bold pop-art colours with halftone texture",
  "clean 3D render with soft shadows",
];

/** Thumbnail-themed prompt (not a product cover). Text stays off the raster so the canvas can edit it. */
function buildImagePrompt(
  mode: "background" | "concept" | "variations",
  input: {
    prompt?: string;
    headline?: string;
    text?: string;
    referenceAssetId?: string;
  },
  width: number,
  height: number,
  index: number,
  thumbnailName?: string,
): string {
  const parts = [
    "Create a high-quality, click-worthy YouTube thumbnail for an affiliate marketing video (not a digital product cover, ebook mockup, or flat gradient placeholder).",
    IMAGE_STYLE_NOTES[mode],
    "Quality bar: professional creator thumbnail — vivid lighting, crisp subject, rich color, no blurry or abstract filler.",
  ];
  const title = input.headline?.trim() || thumbnailName?.trim();
  if (title) {
    parts.push(
      `Topic / intended headline (compose around this idea; do NOT render the words on the image): "${title}"`,
    );
  }
  if (input.text?.trim()) {
    parts.push(`Concept: ${input.text.trim()}`);
  }
  if (input.prompt?.trim()) {
    parts.push(`Prompt / concept: ${input.prompt.trim()}`);
  }
  if (input.referenceAssetId) {
    parts.push(
      "Use the attached reference image as the primary visual guide — closely match its subject, framing, color palette, and style while producing a fresh high-quality thumbnail (not a flat gradient).",
    );
  }
  if (mode === "variations") {
    parts.push(`Style: ${VARIATION_STYLES[index % VARIATION_STYLES.length]}.`);
  }
  parts.push(
    `Exact output size feel for ${width}×${height} (aspect ${width}:${height}).`,
    "Do not include text, letters, logos, watermarks, UI chrome, or fake brand marks on the image.",
  );
  return parts.filter(Boolean).join("\n");
}

function buildThumbnailAiSubject(input: {
  prompt?: string;
  headline?: string;
  text?: string;
}): string {
  return [input.headline, input.text, input.prompt]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" — ");
}

/** Extract headline strings from provider text (JSON array/object or plain lines). */
export function parseHeadlines(raw: string, max: number): string[] {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const out: string[] = [];
  const push = (value: unknown) => {
    if (typeof value !== "string") return;
    const s = value
      .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "")
      .replace(/^["'“”]+|["'“”]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (s) out.push(s.slice(0, 100));
  };

  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      parsed.forEach((item) =>
        push(
          typeof item === "object" && item
            ? ((item as Record<string, unknown>).headline ??
                (item as Record<string, unknown>).text)
            : item,
        ),
      );
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.headlines)) obj.headlines.forEach(push);
      else push(obj.headline);
    } else {
      push(parsed);
    }
  } catch {
    cleaned.split(/\r?\n/).forEach(push);
  }

  const seen = new Set<string>();
  const unique = out.filter((h) => {
    const k = h.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return unique.slice(0, max);
}

async function refundIfAny(params: {
  userId: string;
  debitId: string | undefined;
  amount: number;
  description: string;
  reason: string;
  metadata?: Record<string, unknown>;
}) {
  if (!params.debitId || params.amount <= 0) return null;
  try {
    return await applyCreditTransaction({
      userId: params.userId,
      type: "REFUND",
      amount: params.amount,
      description: params.description,
      referenceId: `refund:${params.debitId}`,
      metadata: {
        refundOf: params.debitId,
        reason: params.reason,
        ...(params.metadata ?? {}),
      } as Prisma.InputJsonValue,
    });
  } catch (refundErr) {
    console.error("[thumbnails] refund failed", params.debitId, refundErr);
    return null;
  }
}

function reasonFor(err: unknown): string {
  return err instanceof AIProviderError ? err.code : "generation_failed";
}

function aiFailure(err: unknown): Error {
  if (err instanceof AIProviderError) {
    return badRequest(`AI generation failed: ${err.message}`);
  }
  return err instanceof Error ? err : new Error("AI generation failed");
}

export async function generateAi(
  thumbnailId: string,
  userId: string,
  role: string,
  input: ThumbnailAiGenerateInput,
) {
  const thumbnail = await requireOwnedThumbnail(thumbnailId, userId, role);
  const subject = buildThumbnailAiSubject(input);
  if (!subject && !input.referenceAssetId) {
    throw badRequest(
      "Add a headline, topic text, art direction, or a reference image to generate.",
    );
  }
  if (input.mode === "headlines") {
    return generateHeadlines(thumbnail, userId, input, subject || thumbnail.name);
  }
  return generateImages(thumbnail, userId, {
    ...input,
    mode: input.mode,
  });
}

async function generateHeadlines(
  thumbnail: ThumbnailRow,
  userId: string,
  input: ThumbnailAiGenerateInput,
  subject: string,
) {
  const registry = getAIRegistry();
  const apiKey = await requireOpenAIApiKeyForProvider(
    userId,
    registry.text.key,
    "text",
  );
  if (!apiKey && !registry.text.isConfigured()) {
    throw badRequest(
      "AI text provider is not configured. Add your OpenAI API key in Settings.",
    );
  }

  const cost = env().CREDIT_COST_WRITE_POST;
  const referenceId = `thumbnail-ai:headlines:${thumbnail.id}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Thumbnail AI headlines",
      referenceId,
      metadata: {
        feature: "thumbnail_ai",
        mode: "headlines",
        thumbnailId: thumbnail.id,
      },
    });
  }

  try {
    // Single paid call — never retried.
    const completion = await registry.text.generateText({
      system:
        "You write short, punchy video thumbnail headlines for affiliate marketers. Never invent prices, discounts, guarantees, testimonials or medical claims.",
      prompt: [
        `Write ${input.count} different thumbnail headlines (max 6 words each) for: ${subject}`,
        "Return ONLY a JSON array of strings.",
      ].join("\n"),
      maxTokens: 400,
      apiKey,
    });
    const headlines = parseHeadlines(completion.text, input.count);
    if (headlines.length === 0) {
      throw new AIProviderError(
        "PROVIDER_ERROR",
        "Provider returned no usable headlines",
      );
    }
    return {
      mode: "headlines" as const,
      headlines,
      creditCost: cost,
      refunded: 0,
      creditTransactionId: debit?.transaction.id ?? null,
      balance: debit?.balance ?? null,
      providerKey: registry.text.key,
    };
  } catch (err) {
    await refundIfAny({
      userId,
      debitId: debit?.transaction.id,
      amount: cost,
      description: "Refund: thumbnail headlines failed",
      reason: reasonFor(err),
    });
    throw aiFailure(err);
  }
}

async function generateImages(
  thumbnail: ThumbnailRow,
  userId: string,
  input: ThumbnailAiGenerateInput & {
    mode: "background" | "concept" | "variations";
  },
) {
  const registry = getAIRegistry();
  const apiKey = await requireOpenAIApiKeyForProvider(
    userId,
    registry.image.key,
    "image",
  );
  if (!apiKey && !registry.image.isConfigured()) {
    throw badRequest(
      "AI image provider is not configured. Add your OpenAI API key in Settings.",
    );
  }

  let referenceImageKey: string | undefined;
  if (input.referenceAssetId) {
    const asset = await prisma.generatedAsset.findFirst({
      where: { id: input.referenceAssetId, userId, status: "READY" },
    });
    if (!asset) throw notFound("Reference image not found");
    if (!asset.mimeType.startsWith("image/")) {
      throw badRequest("Reference asset must be an image");
    }
    referenceImageKey = asset.storageKey;
  }

  const imageCount = input.mode === "variations" ? input.count : 1;
  const unitCost = env().CREDIT_COST_SCENE_IMAGE;
  const totalCost = unitCost * imageCount;
  const referenceId = `thumbnail-ai:${input.mode}:${thumbnail.id}:${randomUUID()}`;

  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (totalCost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -totalCost,
      description: `Thumbnail AI ${input.mode}`,
      referenceId,
      metadata: {
        feature: "thumbnail_ai",
        mode: input.mode,
        thumbnailId: thumbnail.id,
        images: imageCount,
      },
    });
  }

  const storage = createStorageProvider();
  const images: Array<{
    assetId: string;
    url: string;
    mimeType: string;
    prompt: string;
    placeholder: boolean;
  }> = [];
  let failure: unknown = null;
  let placeholderCount = 0;

  // Each image is exactly one paid provider call; failures are never retried.
  for (let i = 0; i < imageCount; i += 1) {
    const prompt = buildImagePrompt(
      input.mode,
      input,
      thumbnail.width,
      thumbnail.height,
      i,
      thumbnail.name,
    );
    try {
      const result = await registry.image.generateImage({
        prompt,
        width: thumbnail.width,
        height: thumbnail.height,
        referenceImageKey,
        apiKey,
      });
      const isPlaceholder = Boolean(result.placeholder);
      if (isPlaceholder) placeholderCount += 1;
      const ext = extensionForMime(result.mimeType, "image");
      const stored = await storage.putObject({
        key: `users/${userId}/thumbnails/${thumbnail.id}/ai-${input.mode}-${randomUUID()}.${ext}`,
        body: result.bytes,
        mimeType: result.mimeType,
      });
      const asset = await prisma.generatedAsset.create({
        data: {
          userId,
          kind: "IMAGE",
          status: "READY",
          storageKey: stored.key,
          mimeType: stored.mimeType,
          byteSize: stored.byteSize,
          checksum: stored.checksum,
          providerKey: isPlaceholder ? "local-placeholder" : registry.image.key,
          creditTransactionId: debit?.transaction.id ?? null,
          metadata: {
            purpose: "thumbnail_ai",
            mode: input.mode,
            thumbnailId: thumbnail.id,
            prompt,
            placeholder: isPlaceholder,
          },
        },
      });
      images.push({
        assetId: asset.id,
        url: `/api/uploads/${asset.id}`,
        mimeType: asset.mimeType,
        prompt,
        placeholder: isPlaceholder,
      });
    } catch (err) {
      failure = err;
      break;
    }
  }

  const failedCount = imageCount - images.length;
  // Placeholders are not live AI — refund those credits so users retry for real quality.
  const refundUnits = failedCount + placeholderCount;
  const refundAmount = unitCost * refundUnits;
  const refund =
    refundUnits > 0
      ? await refundIfAny({
          userId,
          debitId: debit?.transaction.id,
          amount: refundAmount,
          description:
            images.length === 0
              ? "Refund: thumbnail AI generation failed"
              : placeholderCount > 0
                ? "Refund: thumbnail AI rate-limited (placeholder)"
                : "Refund: thumbnail AI generation partially failed",
          reason:
            placeholderCount > 0
              ? "provider_rate_limited_placeholder"
              : reasonFor(failure),
          metadata: {
            failedImages: failedCount,
            placeholderImages: placeholderCount,
            requestedImages: imageCount,
          },
        })
      : null;

  if (images.length === 0) {
    throw aiFailure(failure);
  }

  // Remember generated images on the thumbnail so the editor can re-use them.
  const prevMeta =
    thumbnail.metadata && typeof thumbnail.metadata === "object"
      ? (thumbnail.metadata as Record<string, unknown>)
      : {};
  const prevImages = Array.isArray(prevMeta.aiImages) ? prevMeta.aiImages : [];
  await prisma.thumbnail.update({
    where: { id: thumbnail.id },
    data: {
      metadata: {
        ...prevMeta,
        aiImages: [
          ...images.map((img) => ({
            assetId: img.assetId,
            url: img.url,
            mode: input.mode,
            placeholder: img.placeholder,
          })),
          ...prevImages,
        ].slice(0, 24),
      } as Prisma.InputJsonValue,
    },
  });

  return {
    mode: input.mode,
    images,
    partial: failedCount > 0 || placeholderCount > 0,
    placeholder: placeholderCount > 0,
    creditCost: Math.max(0, totalCost - (refund ? refundAmount : 0)),
    refunded: refund ? refundAmount : 0,
    creditTransactionId: debit?.transaction.id ?? null,
    balance: refund?.balance ?? debit?.balance ?? null,
    providerKey:
      placeholderCount === images.length ? "local-placeholder" : registry.image.key,
  };
}
