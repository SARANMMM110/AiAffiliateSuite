import { randomBytes, randomUUID } from "node:crypto";
import type {
  AttachBonusCampaignsInput,
  BonusListQuery,
  BonusResourceInput,
  CreateBonusInput,
  GenerateBonusCoverInput,
  UpdateBonusInput,
} from "@aas/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { env } from "../../config/env.js";
import { applyCreditTransaction } from "../credits/credit.service.js";
import { requireOpenAIApiKeyForProvider } from "../../services/ai/byok.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { AIProviderError } from "../../services/ai/types.js";
import { createStorageProvider } from "../../services/storage/index.js";
import { extensionForMime } from "../../services/rendering/media-extensions.js";
import { AppError, badRequest, forbidden, notFound } from "../../utils/errors.js";

type DecimalLike = { toNumber(): number } | null | undefined;

export function decimalToNumber(value: DecimalLike): number | null {
  if (value === null || value === undefined) return null;
  return value.toNumber();
}

/* -------------------------------------------------------------------------- */
/* URL / slug helpers                                                         */
/* -------------------------------------------------------------------------- */

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** External URLs must be absolute http(s) (blocks javascript:, data:, etc.). */
function assertExternalUrl(value: string | null | undefined, field: string) {
  if (value === null || value === undefined || value === "") return;
  if (!isHttpUrl(value)) {
    throw badRequest(`${field} must be a valid http(s) URL`);
  }
}

/** Stored asset URLs may be absolute http(s) or an app-relative path. */
function assertAssetUrl(value: string | null | undefined, field: string) {
  if (value === null || value === undefined || value === "") return;
  if (value.startsWith("/") && !value.startsWith("//")) return;
  if (!isHttpUrl(value)) {
    throw badRequest(`${field} must be an http(s) URL or a relative path`);
  }
}

function validateBonusUrls(input: {
  externalUrl?: string | null;
  coverImageUrl?: string | null;
  resources?: BonusResourceInput[];
}) {
  assertExternalUrl(input.externalUrl, "externalUrl");
  assertAssetUrl(input.coverImageUrl, "coverImageUrl");
  for (const r of input.resources ?? []) {
    assertExternalUrl(r.externalUrl, "resources.externalUrl");
    assertAssetUrl(r.fileUrl, "resources.fileUrl");
  }
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base || "bonus";
}

async function generateUniqueSlug(userId: string, name: string) {
  for (let i = 0; i < 6; i += 1) {
    const slug = `${slugify(name)}-${randomBytes(3).toString("hex")}`;
    const exists = await prisma.bonus.findFirst({
      where: { userId, slug },
      select: { id: true },
    });
    if (!exists) return slug;
  }
  return `${slugify(name)}-${randomBytes(6).toString("hex")}`;
}

/* -------------------------------------------------------------------------- */
/* Mapping                                                                    */
/* -------------------------------------------------------------------------- */

type BonusRow = Prisma.BonusGetPayload<{
  include: {
    resources: true;
    campaigns: { select: { id: true; name: true; status: true } };
    bundles: { select: { bundleId: true } };
  };
}>;

function mapResource(r: BonusRow["resources"][number]) {
  return {
    id: r.id,
    bonusId: r.bonusId,
    title: r.title,
    description: r.description,
    resourceType: r.resourceType,
    fileUrl: r.fileUrl,
    fileAssetId: r.fileAssetId,
    externalUrl: r.externalUrl,
    sortOrder: r.sortOrder,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapBenefits(value: Prisma.JsonValue | null): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}

export function mapBonusSummary(b: {
  id: string;
  name: string;
  shortDescription: string | null;
  category: string | null;
  coverImageUrl: string | null;
  bonusValue: DecimalLike;
  originalValue: DecimalLike;
  bonusType: string;
  deliveryType: string;
  status: string;
  slug: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { resources: number; campaigns: number };
}) {
  return {
    id: b.id,
    name: b.name,
    shortDescription: b.shortDescription,
    category: b.category,
    coverImageUrl: b.coverImageUrl,
    bonusValue: decimalToNumber(b.bonusValue),
    originalValue: decimalToNumber(b.originalValue),
    bonusType: b.bonusType,
    deliveryType: b.deliveryType,
    status: b.status,
    slug: b.slug,
    resourceCount: b._count?.resources ?? 0,
    campaignCount: b._count?.campaigns ?? 0,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

function mapBonusDetail(b: BonusRow) {
  return {
    id: b.id,
    userId: b.userId,
    name: b.name,
    shortDescription: b.shortDescription,
    detailedDescription: b.detailedDescription,
    category: b.category,
    coverImageUrl: b.coverImageUrl,
    coverAssetId: b.coverAssetId,
    bonusValue: decimalToNumber(b.bonusValue),
    originalValue: decimalToNumber(b.originalValue),
    bonusType: b.bonusType,
    deliveryType: b.deliveryType,
    benefits: mapBenefits(b.benefits),
    targetAudience: b.targetAudience,
    instructions: b.instructions,
    callToAction: b.callToAction,
    status: b.status,
    slug: b.slug,
    externalUrl: b.externalUrl,
    resources: [...b.resources]
      .sort((a, c) => a.sortOrder - c.sortOrder)
      .map(mapResource),
    campaigns: b.campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
    })),
    bundleIds: b.bundles.map((x) => x.bundleId),
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

const detailInclude = {
  resources: { orderBy: { sortOrder: "asc" as const } },
  campaigns: { select: { id: true, name: true, status: true } },
  bundles: { select: { bundleId: true } },
} satisfies Prisma.BonusInclude;

/* -------------------------------------------------------------------------- */
/* Ownership                                                                  */
/* -------------------------------------------------------------------------- */

async function requireOwnedBonus(bonusId: string, userId: string) {
  const bonus = await prisma.bonus.findUnique({
    where: { id: bonusId },
    select: { id: true, userId: true },
  });
  if (!bonus) throw notFound("Bonus not found");
  if (bonus.userId !== userId) throw forbidden("You do not own this bonus");
  return bonus;
}

async function loadDetail(bonusId: string) {
  const row = await prisma.bonus.findUnique({
    where: { id: bonusId },
    include: detailInclude,
  });
  if (!row) throw notFound("Bonus not found");
  return mapBonusDetail(row);
}

async function assertOwnedAssets(userId: string, ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (unique.length === 0) return;
  const owned = await prisma.generatedAsset.count({
    where: { id: { in: unique }, userId },
  });
  if (owned !== unique.length) {
    throw forbidden("One or more assets are not accessible");
  }
}

async function requireOwnedCampaigns(userId: string, campaignIds: string[]) {
  const ids = [...new Set(campaignIds)];
  if (ids.length === 0) return ids;
  const campaigns = await prisma.campaign.findMany({
    where: { id: { in: ids } },
    select: { id: true, userId: true },
  });
  if (campaigns.length !== ids.length) throw notFound("Campaign not found");
  if (campaigns.some((c) => c.userId !== userId)) {
    throw forbidden("You do not own one or more campaigns");
  }
  return ids;
}

/* -------------------------------------------------------------------------- */
/* CRUD                                                                       */
/* -------------------------------------------------------------------------- */

function resourceCreateData(resources: BonusResourceInput[]) {
  return resources.map((r, index) => ({
    title: r.title,
    description: r.description ?? null,
    resourceType: r.resourceType ?? null,
    fileUrl: r.fileUrl ?? null,
    fileAssetId: r.fileAssetId ?? null,
    externalUrl: r.externalUrl ?? null,
    sortOrder: r.sortOrder ?? index,
  }));
}

export async function createBonus(userId: string, input: CreateBonusInput) {
  const { assertFeatureEnabled } = await import("../plans/plan-limits.js");
  await assertFeatureEnabled(userId, "bonuses", "Bonuses");

  validateBonusUrls(input);
  await assertOwnedAssets(userId, [
    input.coverAssetId,
    ...(input.resources ?? []).map((r) => r.fileAssetId),
  ]);
  const { resources, benefits, ...rest } = input;
  const created = await prisma.bonus.create({
    data: {
      ...rest,
      userId,
      status: "DRAFT",
      benefits: benefits ?? undefined,
      resources: resources?.length
        ? { create: resourceCreateData(resources) }
        : undefined,
    },
    include: detailInclude,
  });
  return mapBonusDetail(created);
}

export async function getBonus(bonusId: string, userId: string) {
  await requireOwnedBonus(bonusId, userId);
  return loadDetail(bonusId);
}

function buildBonusCoverPrompt(
  bonus: { name: string; shortDescription: string | null; detailedDescription: string | null; bonusType: string },
  input: GenerateBonusCoverInput,
) {
  const parts = [
    "Create a high-quality polished digital product cover image for an affiliate bonus offer — sharp detail, professional marketing look (not a flat gradient placeholder).",
    `Bonus title: ${bonus.name}`,
    `Bonus type: ${bonus.bonusType}`,
  ];
  if (bonus.shortDescription?.trim()) {
    parts.push(`Summary: ${bonus.shortDescription.trim()}`);
  }
  if (bonus.detailedDescription?.trim()) {
    parts.push(`Details: ${bonus.detailedDescription.trim().slice(0, 600)}`);
  }
  if (input.headline?.trim()) {
    parts.push(`Cover headline text to feature: "${input.headline.trim()}"`);
  }
  if (input.text?.trim()) {
    parts.push(`Supporting cover text: "${input.text.trim()}"`);
  }
  if (input.prompt?.trim()) {
    parts.push(`Art direction: ${input.prompt.trim()}`);
  }
  if (input.referenceAssetId) {
    parts.push(
      "Match the mood, color palette, and composition of the attached reference image while creating an original cover.",
    );
  }
  parts.push(
    "Clean marketing composition, readable space for title text, no watermark, no UI chrome, high-quality product visual.",
  );
  return parts.join("\n");
}

export async function generateBonusCover(
  bonusId: string,
  userId: string,
  input: GenerateBonusCoverInput,
) {
  await requireOwnedBonus(bonusId, userId);
  const bonus = await prisma.bonus.findUniqueOrThrow({
    where: { id: bonusId },
    select: {
      id: true,
      name: true,
      shortDescription: true,
      detailedDescription: true,
      bonusType: true,
    },
  });
  const registry = getAIRegistry();
  const apiKey = await requireOpenAIApiKeyForProvider(
    userId,
    registry.image.key,
    "image",
  );
  if (!apiKey && !registry.image.isConfigured()) {
    throw badRequest(
      "AI image provider is not configured. Add your OpenAI API key in Settings, or set a server image provider.",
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

  const hasText =
    Boolean(input.prompt?.trim()) ||
    Boolean(input.headline?.trim()) ||
    Boolean(input.text?.trim()) ||
    Boolean(bonus.shortDescription?.trim()) ||
    Boolean(bonus.detailedDescription?.trim()) ||
    Boolean(bonus.name?.trim());
  if (!hasText && !referenceImageKey) {
    throw badRequest("Add cover text, a prompt, or a reference image to generate a cover.");
  }

  const cost = env().CREDIT_COST_SCENE_IMAGE;
  const referenceId = `bonus-cover:${bonusId}:${randomUUID()}`;
  let debit: Awaited<ReturnType<typeof applyCreditTransaction>> | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Bonus cover image",
      referenceId,
      metadata: { feature: "bonus_cover", bonusId },
    });
  }

  const prompt = buildBonusCoverPrompt(bonus, input);
  try {
    const result = await registry.image.generateImage({
      prompt,
      width: 1280,
      height: 720,
      referenceImageKey,
      apiKey,
    });
    const isPlaceholder = Boolean(result.placeholder);
    if (isPlaceholder && debit && cost > 0) {
      await applyCreditTransaction({
        userId,
        type: "REFUND",
        amount: cost,
        description: "Refund: bonus cover rate-limited (placeholder)",
        referenceId: `refund:${debit.transaction.id}`,
        metadata: { refundOf: debit.transaction.id, placeholder: true },
      });
    }
    const storage = createStorageProvider();
    const ext = extensionForMime(result.mimeType, "image");
    const stored = await storage.putObject({
      key: `users/${userId}/bonuses/${bonusId}/cover-${randomUUID()}.${ext}`,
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
          purpose: "bonus_cover",
          bonusId,
          prompt,
          headline: input.headline ?? null,
          text: input.text ?? null,
          referenceAssetId: input.referenceAssetId ?? null,
          placeholder: isPlaceholder,
        },
      },
    });
    const coverImageUrl = `/api/uploads/${asset.id}`;
    const updated = await prisma.bonus.update({
      where: { id: bonusId },
      data: {
        coverAssetId: asset.id,
        coverImageUrl,
      },
      include: detailInclude,
    });
    return {
      bonus: mapBonusDetail(updated),
      image: {
        assetId: asset.id,
        url: coverImageUrl,
        mimeType: asset.mimeType,
        prompt,
        placeholder: isPlaceholder,
      },
      creditCost: isPlaceholder ? 0 : cost,
      placeholder: isPlaceholder,
    };
  } catch (err) {
    if (debit && cost > 0) {
      await applyCreditTransaction({
        userId,
        type: "REFUND",
        amount: cost,
        description: "Refund: bonus cover image failed",
        referenceId: `refund:${debit.transaction.id}`,
        metadata: { refundOf: debit.transaction.id },
      });
    }
    if (err instanceof AIProviderError) {
      const msg = err.message;
      if (/spend limit|insufficient_quota|billing/i.test(msg)) {
        throw new AppError(402, "PROVIDER_QUOTA", msg);
      }
      if (/rate limit/i.test(msg)) {
        throw new AppError(429, "RATE_LIMITED", msg);
      }
      throw badRequest(msg);
    }
    throw err;
  }
}

export async function updateBonus(
  bonusId: string,
  userId: string,
  input: UpdateBonusInput,
) {
  const existing = await prisma.bonus.findUnique({ where: { id: bonusId } });
  if (!existing) throw notFound("Bonus not found");
  if (existing.userId !== userId) throw forbidden("You do not own this bonus");

  validateBonusUrls(input);
  await assertOwnedAssets(userId, [
    input.coverAssetId,
    ...(input.resources ?? []).map((r) => r.fileAssetId),
  ]);

  const { resources, benefits, status, ...rest } = input;
  const nextName = rest.name ?? existing.name;

  let slug: string | undefined;
  if (status === "PUBLISHED" && !existing.slug) {
    slug = await generateUniqueSlug(userId, nextName);
  }

  await prisma.$transaction(async (tx) => {
    if (resources) {
      await tx.bonusResource.deleteMany({ where: { bonusId } });
      if (resources.length > 0) {
        await tx.bonusResource.createMany({
          data: resourceCreateData(resources).map((r) => ({ ...r, bonusId })),
        });
      }
    }
    await tx.bonus.update({
      where: { id: bonusId },
      data: {
        ...rest,
        benefits: benefits ?? undefined,
        status,
        slug,
      },
    });
  });
  return loadDetail(bonusId);
}

export async function deleteBonus(bonusId: string, userId: string) {
  await requireOwnedBonus(bonusId, userId);
  // Resources and bundle items cascade; campaign join rows cascade too.
  await prisma.bonus.delete({ where: { id: bonusId } });
  return { id: bonusId, deleted: true };
}

export async function duplicateBonus(bonusId: string, userId: string) {
  await requireOwnedBonus(bonusId, userId);
  const source = await prisma.bonus.findUniqueOrThrow({
    where: { id: bonusId },
    include: { resources: { orderBy: { sortOrder: "asc" } } },
  });
  const copyName = `${source.name.slice(0, 150)} (Copy)`;
  const created = await prisma.bonus.create({
    data: {
      userId,
      name: copyName,
      shortDescription: source.shortDescription,
      detailedDescription: source.detailedDescription,
      category: source.category,
      coverImageUrl: source.coverImageUrl,
      coverAssetId: source.coverAssetId,
      bonusValue: source.bonusValue,
      originalValue: source.originalValue,
      bonusType: source.bonusType,
      deliveryType: source.deliveryType,
      benefits: source.benefits ?? undefined,
      targetAudience: source.targetAudience,
      instructions: source.instructions,
      callToAction: source.callToAction,
      externalUrl: source.externalUrl,
      status: "DRAFT",
      slug: null,
      resources: {
        create: source.resources.map((r) => ({
          title: r.title,
          description: r.description,
          resourceType: r.resourceType,
          fileUrl: r.fileUrl,
          fileAssetId: r.fileAssetId,
          externalUrl: r.externalUrl,
          sortOrder: r.sortOrder,
        })),
      },
    },
    include: detailInclude,
  });
  return mapBonusDetail(created);
}

/* -------------------------------------------------------------------------- */
/* Status transitions                                                         */
/* -------------------------------------------------------------------------- */

export async function publishBonus(bonusId: string, userId: string) {
  const existing = await prisma.bonus.findUnique({ where: { id: bonusId } });
  if (!existing) throw notFound("Bonus not found");
  if (existing.userId !== userId) throw forbidden("You do not own this bonus");
  if (!existing.name.trim()) throw badRequest("Bonus needs a name to publish");
  const slug = existing.slug ?? (await generateUniqueSlug(userId, existing.name));
  await prisma.bonus.update({
    where: { id: bonusId },
    data: { status: "PUBLISHED", slug },
  });
  return loadDetail(bonusId);
}

export async function unpublishBonus(bonusId: string, userId: string) {
  await requireOwnedBonus(bonusId, userId);
  await prisma.bonus.update({
    where: { id: bonusId },
    data: { status: "DRAFT" },
  });
  return loadDetail(bonusId);
}

export async function archiveBonus(bonusId: string, userId: string) {
  await requireOwnedBonus(bonusId, userId);
  await prisma.bonus.update({
    where: { id: bonusId },
    data: { status: "ARCHIVED" },
  });
  return loadDetail(bonusId);
}

/* -------------------------------------------------------------------------- */
/* List / stats                                                               */
/* -------------------------------------------------------------------------- */

export async function listBonuses(userId: string, query: BonusListQuery) {
  const where: Prisma.BonusWhereInput = { userId };
  if (query.status) where.status = query.status;
  if (query.bonusType) where.bonusType = query.bonusType;
  if (query.campaignId) where.campaigns = { some: { id: query.campaignId } };
  if (query.q) {
    where.OR = [
      { name: { contains: query.q } },
      { shortDescription: { contains: query.q } },
      { category: { contains: query.q } },
    ];
  }

  const orderBy: Prisma.BonusOrderByWithRelationInput =
    query.sort === "bonusValue"
      ? { bonusValue: { sort: query.order, nulls: "last" } }
      : { [query.sort]: query.order };

  const [total, rows] = await Promise.all([
    prisma.bonus.count({ where }),
    prisma.bonus.findMany({
      where,
      orderBy: [orderBy, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { _count: { select: { resources: true, campaigns: true } } },
    }),
  ]);

  return {
    items: rows.map(mapBonusSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getBonusStats(userId: string) {
  const [total, published, draft, archived, attachedToCampaigns] =
    await Promise.all([
      prisma.bonus.count({ where: { userId } }),
      prisma.bonus.count({ where: { userId, status: "PUBLISHED" } }),
      prisma.bonus.count({ where: { userId, status: "DRAFT" } }),
      prisma.bonus.count({ where: { userId, status: "ARCHIVED" } }),
      prisma.bonus.count({
        where: { userId, campaigns: { some: {} } },
      }),
    ]);
  return { total, published, draft, archived, attachedToCampaigns };
}

/* -------------------------------------------------------------------------- */
/* Campaign attach / detach (link only — never duplicates the bonus)          */
/* -------------------------------------------------------------------------- */

export async function attachCampaigns(
  bonusId: string,
  userId: string,
  input: AttachBonusCampaignsInput,
) {
  await requireOwnedBonus(bonusId, userId);
  const ids = await requireOwnedCampaigns(userId, input.campaignIds);
  if (ids.length > 0) {
    await prisma.bonus.update({
      where: { id: bonusId },
      data: { campaigns: { connect: ids.map((id) => ({ id })) } },
    });
  }
  return loadDetail(bonusId);
}

export async function detachCampaigns(
  bonusId: string,
  userId: string,
  input: AttachBonusCampaignsInput,
) {
  await requireOwnedBonus(bonusId, userId);
  const ids = await requireOwnedCampaigns(userId, input.campaignIds);
  if (ids.length > 0) {
    await prisma.bonus.update({
      where: { id: bonusId },
      data: { campaigns: { disconnect: ids.map((id) => ({ id })) } },
    });
  }
  return loadDetail(bonusId);
}

/* -------------------------------------------------------------------------- */
/* Public                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Public view — only PUBLISHED bonuses. Internal fields (owner id, campaigns,
 * resource file/external URLs) are intentionally not exposed.
 */
export async function getPublicBonusBySlug(slug: string) {
  const bonus = await prisma.bonus.findFirst({
    where: { slug, status: "PUBLISHED" },
    orderBy: { updatedAt: "desc" },
    include: { resources: { orderBy: { sortOrder: "asc" } } },
  });
  if (!bonus) throw notFound("Bonus not found");
  return {
    id: bonus.id,
    name: bonus.name,
    slug: bonus.slug,
    shortDescription: bonus.shortDescription,
    detailedDescription: bonus.detailedDescription,
    category: bonus.category,
    coverImageUrl: bonus.coverImageUrl,
    bonusValue: decimalToNumber(bonus.bonusValue),
    originalValue: decimalToNumber(bonus.originalValue),
    bonusType: bonus.bonusType,
    deliveryType: bonus.deliveryType,
    benefits: mapBenefits(bonus.benefits),
    targetAudience: bonus.targetAudience,
    instructions: bonus.instructions,
    callToAction: bonus.callToAction,
    resources: bonus.resources.map((r) => ({
      title: r.title,
      description: r.description,
      resourceType: r.resourceType,
      sortOrder: r.sortOrder,
    })),
    updatedAt: bonus.updatedAt.toISOString(),
  };
}
