import { Prisma } from "@prisma/client";
import type {
  AttachCampaignAssetInput,
  CampaignAnalyticsQuery,
  CampaignAssetKind,
  CampaignEventType,
  CampaignListQuery,
  CampaignStatus,
  CreateCampaignInput,
  RecordCampaignEventInput,
  UpdateCampaignInput,
} from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { conflict, notFound, validationError } from "../../utils/errors.js";

/**
 * Campaign Studio service.
 *
 * NOTE: `Campaign` (marketing campaign / offer workspace) is unrelated to
 * `EmailCampaign` (an email broadcast). EmailCampaigns can be *attached* to a
 * Campaign via a CampaignAsset of kind EMAIL_CAMPAIGN, nothing more.
 *
 * ---------------------------------------------------------------------------
 * Status lifecycle (enforced by `assertTransition`)
 * ---------------------------------------------------------------------------
 *   DRAFT     -> ACTIVE, ARCHIVED
 *   ACTIVE    -> PAUSED, COMPLETED, ARCHIVED
 *   PAUSED    -> ACTIVE, COMPLETED, ARCHIVED
 *   COMPLETED -> ARCHIVED, DRAFT (re-open as a draft to edit and relaunch)
 *   ARCHIVED  -> DRAFT only (must be restored to DRAFT before it can go ACTIVE)
 *
 * Any other transition (including same-status "transitions") is rejected with
 * 409 CONFLICT. Going ACTIVE only requires a campaign name (always present);
 * missing affiliate/tracking URLs or landing pages do NOT block activation
 * but are reported honestly by `getReadiness` and in the status response.
 *
 * Deletion is a hard delete. Because CampaignActivity rows cascade with the
 * campaign, the activity trail is removed with it. Attached resources
 * (landing pages, bonuses, ...) are never deleted: only the association is.
 */

export const CAMPAIGN_STATUS_TRANSITIONS: Record<
  CampaignStatus,
  readonly CampaignStatus[]
> = {
  DRAFT: ["ACTIVE", "ARCHIVED"],
  ACTIVE: ["PAUSED", "COMPLETED", "ARCHIVED"],
  PAUSED: ["ACTIVE", "COMPLETED", "ARCHIVED"],
  COMPLETED: ["ARCHIVED", "DRAFT"],
  ARCHIVED: ["DRAFT"],
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(id: string, label = "Campaign"): void {
  if (!UUID_RE.test(id)) {
    throw notFound(`${label} not found`);
  }
}

export function assertTransition(from: CampaignStatus, to: CampaignStatus) {
  const allowed = CAMPAIGN_STATUS_TRANSITIONS[from];
  if (!allowed.includes(to)) {
    const hint =
      from === "ARCHIVED" && to === "ACTIVE"
        ? " Restore the campaign to DRAFT before activating it."
        : "";
    throw conflict(`Cannot change campaign status from ${from} to ${to}.${hint}`, {
      from,
      to,
      allowed,
    });
  }
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

function normalizeUrl(
  value: string | null | undefined,
  field: string,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw validationError(`${field} must be a valid URL`, { field });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw validationError(`${field} must use http or https`, { field });
  }
  return trimmed;
}

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(value);
}

function assertDateRange(start: Date | null, end: Date | null) {
  if (start && end && end.getTime() < start.getTime()) {
    throw validationError("endDate must not be before startDate", {
      field: "endDate",
    });
  }
}

type CampaignRow = Prisma.CampaignGetPayload<{
  include: { _count: { select: { assets: true } } };
}>;

export function mapCampaign(c: CampaignRow | Prisma.CampaignGetPayload<object>) {
  const withCount = c as Partial<CampaignRow>;
  return {
    id: c.id,
    projectId: c.projectId,
    name: c.name,
    description: c.description,
    objective: c.objective,
    campaignType: c.campaignType,
    targetAudience: c.targetAudience,
    marketNiche: c.marketNiche,
    status: c.status as CampaignStatus,
    startDate: c.startDate?.toISOString() ?? null,
    endDate: c.endDate?.toISOString() ?? null,
    productName: c.productName,
    productDescription: c.productDescription,
    vendorName: c.vendorName,
    affiliateUrl: c.affiliateUrl,
    trackingUrl: c.trackingUrl,
    productPrice: c.productPrice,
    commissionInfo: c.commissionInfo,
    offerDetails: c.offerDetails,
    promotionalNotes: c.promotionalNotes,
    coreAngle: c.coreAngle,
    mainBenefit: c.mainBenefit,
    usp: c.usp,
    primaryMessage: c.primaryMessage,
    callToAction: c.callToAction,
    trafficSources: Array.isArray(c.trafficSources)
      ? (c.trafficSources as string[])
      : [],
    promotionalStrategy: c.promotionalStrategy,
    notes: c.notes,
    assetCount: withCount._count?.assets,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

async function logActivity(
  tx: Prisma.TransactionClient | typeof prisma,
  campaignId: string,
  userId: string,
  action: string,
  summary: string,
  metadata?: Prisma.InputJsonValue,
) {
  await tx.campaignActivity.create({
    data: { campaignId, userId, action, summary, metadata },
  });
}

async function assertProjectOwned(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true },
  });
  if (!project) {
    throw notFound("Project not found");
  }
}

/** Load a campaign owned by `userId`; cross-user access is reported as 404. */
export async function getOwnedCampaign(userId: string, id: string) {
  assertUuid(id);
  const campaign = await prisma.campaign.findFirst({
    where: { id, userId },
    include: { _count: { select: { assets: true } } },
  });
  if (!campaign) {
    throw notFound("Campaign not found");
  }
  return campaign;
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

function buildWriteData(input: UpdateCampaignInput) {
  const data: Record<string, unknown> = {};
  const passthrough = [
    "name",
    "description",
    "objective",
    "campaignType",
    "targetAudience",
    "marketNiche",
    "productName",
    "productDescription",
    "vendorName",
    "productPrice",
    "commissionInfo",
    "offerDetails",
    "promotionalNotes",
    "coreAngle",
    "mainBenefit",
    "usp",
    "primaryMessage",
    "callToAction",
    "promotionalStrategy",
    "notes",
    "projectId",
  ] as const;
  const source = input as Record<string, unknown>;
  for (const key of passthrough) {
    if (source[key] !== undefined) data[key] = source[key];
  }
  if (input.affiliateUrl !== undefined) {
    data.affiliateUrl = normalizeUrl(input.affiliateUrl, "affiliateUrl");
  }
  if (input.trackingUrl !== undefined) {
    data.trackingUrl = normalizeUrl(input.trackingUrl, "trackingUrl");
  }
  if (input.startDate !== undefined) data.startDate = toDate(input.startDate);
  if (input.endDate !== undefined) data.endDate = toDate(input.endDate);
  if (input.trafficSources !== undefined) {
    data.trafficSources = [...new Set(input.trafficSources)];
  }
  return data;
}

export async function createCampaign(userId: string, input: CreateCampaignInput) {
  const { assertWithinQuota } = await import("../plans/plan-limits.js");
  await assertWithinQuota(userId, "campaigns");

  const status = input.status ?? "DRAFT";
  if (status !== "DRAFT" && status !== "ACTIVE") {
    throw validationError("A new campaign can only be created as DRAFT or ACTIVE", {
      field: "status",
    });
  }
  const data = buildWriteData(input);
  assertDateRange(
    (data.startDate as Date | null | undefined) ?? null,
    (data.endDate as Date | null | undefined) ?? null,
  );
  if (input.projectId) await assertProjectOwned(userId, input.projectId);

  const campaign = await prisma.$transaction(async (tx) => {
    const created = await tx.campaign.create({
      data: {
        ...(data as Prisma.CampaignUncheckedCreateInput),
        name: input.name,
        userId,
        status,
      },
      include: { _count: { select: { assets: true } } },
    });
    await logActivity(tx, created.id, userId, "created", `Created campaign "${created.name}"`, {
      status,
    });
    return created;
  });
  return mapCampaign(campaign);
}

export async function listCampaigns(userId: string, query: CampaignListQuery) {
  const where: Prisma.CampaignWhereInput = { userId };
  if (query.status) where.status = query.status;
  if (query.q) {
    const contains = { contains: query.q };
    where.OR = [
      { name: contains },
      { description: contains },
      { productName: contains },
      { vendorName: contains },
      { objective: contains },
      { marketNiche: contains },
    ];
  }
  const orderBy: Prisma.CampaignOrderByWithRelationInput[] = [
    { [query.sort]: query.order },
    { id: "asc" },
  ];
  const [total, items] = await Promise.all([
    prisma.campaign.count({ where }),
    prisma.campaign.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { _count: { select: { assets: true } } },
    }),
  ]);
  return {
    items: items.map(mapCampaign),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getCampaign(userId: string, id: string) {
  return mapCampaign(await getOwnedCampaign(userId, id));
}

export async function updateCampaign(
  userId: string,
  id: string,
  input: UpdateCampaignInput,
) {
  const existing = await getOwnedCampaign(userId, id);
  const { status: requestedStatus, ...rest } = input;
  const data = buildWriteData(rest);

  if (input.name !== undefined && !input.name.trim()) {
    throw validationError("name is required", { field: "name" });
  }
  assertDateRange(
    ((data.startDate as Date | null | undefined) !== undefined
      ? (data.startDate as Date | null)
      : existing.startDate) ?? null,
    ((data.endDate as Date | null | undefined) !== undefined
      ? (data.endDate as Date | null)
      : existing.endDate) ?? null,
  );
  if (input.projectId) await assertProjectOwned(userId, input.projectId);

  const statusChange =
    requestedStatus !== undefined && requestedStatus !== existing.status
      ? requestedStatus
      : null;
  if (statusChange) assertTransition(existing.status, statusChange);

  const changedFields = Object.keys(data).filter((key) => {
    const next = data[key];
    const prev = (existing as Record<string, unknown>)[key];
    if (next instanceof Date) {
      return !(prev instanceof Date) || prev.getTime() !== next.getTime();
    }
    return JSON.stringify(next) !== JSON.stringify(prev ?? null);
  });

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.campaign.update({
      where: { id },
      data: {
        ...(data as Prisma.CampaignUncheckedUpdateInput),
        ...(statusChange ? { status: statusChange } : {}),
      },
      include: { _count: { select: { assets: true } } },
    });
    if (changedFields.length > 0) {
      await logActivity(tx, id, userId, "updated", "Updated campaign details", {
        fields: changedFields,
      });
    }
    if (statusChange) {
      await logActivity(
        tx,
        id,
        userId,
        "status_changed",
        `Status changed from ${existing.status} to ${statusChange}`,
        { from: existing.status, to: statusChange },
      );
    }
    return row;
  });
  return mapCampaign(updated);
}

export async function deleteCampaign(userId: string, id: string) {
  const existing = await getOwnedCampaign(userId, id);
  // Deletes CampaignAsset / CampaignEvent / CampaignActivity (cascade) and the
  // implicit M2M join rows only. Attached resources themselves are untouched.
  await prisma.campaign.delete({ where: { id: existing.id } });
  return { deleted: true as const, id: existing.id };
}

export async function duplicateCampaign(userId: string, id: string) {
  const source = await getOwnedCampaign(userId, id);
  const full = await prisma.campaign.findFirstOrThrow({
    where: { id, userId },
    include: {
      assets: true,
      bonuses: { select: { id: true } },
      thumbnails: { select: { id: true } },
      bundles: { select: { id: true } },
    },
  });
  const suffix = " (Copy)";
  const name = `${source.name.slice(0, 160 - suffix.length)}${suffix}`;

  const created = await prisma.$transaction(async (tx) => {
    const copy = await tx.campaign.create({
      data: {
        userId,
        projectId: source.projectId,
        name,
        description: source.description,
        objective: source.objective,
        campaignType: source.campaignType,
        targetAudience: source.targetAudience,
        marketNiche: source.marketNiche,
        status: "DRAFT",
        startDate: source.startDate,
        endDate: source.endDate,
        productName: source.productName,
        productDescription: source.productDescription,
        vendorName: source.vendorName,
        affiliateUrl: source.affiliateUrl,
        trackingUrl: source.trackingUrl,
        productPrice: source.productPrice,
        commissionInfo: source.commissionInfo,
        offerDetails: source.offerDetails,
        promotionalNotes: source.promotionalNotes,
        coreAngle: source.coreAngle,
        mainBenefit: source.mainBenefit,
        usp: source.usp,
        primaryMessage: source.primaryMessage,
        callToAction: source.callToAction,
        trafficSources: source.trafficSources ?? Prisma.JsonNull,
        promotionalStrategy: source.promotionalStrategy,
        notes: source.notes,
        bonuses: { connect: full.bonuses },
        thumbnails: { connect: full.thumbnails },
        bundles: { connect: full.bundles },
        assets: {
          create: full.assets.map((a) => ({
            kind: a.kind,
            resourceId: a.resourceId,
            label: a.label,
            sortOrder: a.sortOrder,
            metadata: a.metadata ?? Prisma.JsonNull,
          })),
        },
      },
      include: { _count: { select: { assets: true } } },
    });
    await logActivity(
      tx,
      copy.id,
      userId,
      "duplicated",
      `Duplicated from "${source.name}"`,
      { sourceCampaignId: source.id, assetsCopied: full.assets.length },
    );
    return copy;
  });
  return mapCampaign(created);
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

export async function changeCampaignStatus(
  userId: string,
  id: string,
  next: CampaignStatus,
) {
  const existing = await getOwnedCampaign(userId, id);
  assertTransition(existing.status, next);
  // ACTIVE requires only a name, which every campaign has by construction.
  if (next === "ACTIVE" && !existing.name.trim()) {
    throw validationError("A campaign needs a name before it can be activated", {
      field: "name",
    });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.campaign.update({
      where: { id },
      data: { status: next },
      include: { _count: { select: { assets: true } } },
    });
    await logActivity(
      tx,
      id,
      userId,
      "status_changed",
      `Status changed from ${existing.status} to ${next}`,
      { from: existing.status, to: next },
    );
    return row;
  });
  const readiness = next === "ACTIVE" ? await getReadiness(userId, id) : null;
  return { campaign: mapCampaign(updated), readiness };
}

// ---------------------------------------------------------------------------
// Assets (associations)
// ---------------------------------------------------------------------------

type ResourceSummary = { id: string; title: string };

/** Find resources of `kind` owned by `userId` (ids not owned are simply absent). */
async function findOwnedResources(
  userId: string,
  kind: CampaignAssetKind,
  ids: string[],
): Promise<ResourceSummary[]> {
  if (ids.length === 0) return [];
  const where = { id: { in: ids }, userId };
  switch (kind) {
    case "LANDING_PAGE":
      return (
        await prisma.landingPage.findMany({ where, select: { id: true, title: true } })
      ).map((r) => ({ id: r.id, title: r.title }));
    case "EMAIL_TEMPLATE":
      return (
        await prisma.emailTemplate.findMany({ where, select: { id: true, name: true } })
      ).map((r) => ({ id: r.id, title: r.name }));
    case "EMAIL_CAMPAIGN":
      return (
        await prisma.emailCampaign.findMany({ where, select: { id: true, name: true } })
      ).map((r) => ({ id: r.id, title: r.name }));
    case "VIDEO_PROJECT":
      return (
        await prisma.videoProject.findMany({ where, select: { id: true, title: true } })
      ).map((r) => ({ id: r.id, title: r.title }));
    case "THUMBNAIL":
      return (
        await prisma.thumbnail.findMany({ where, select: { id: true, name: true } })
      ).map((r) => ({ id: r.id, title: r.name }));
    case "BONUS":
      return (
        await prisma.bonus.findMany({ where, select: { id: true, name: true } })
      ).map((r) => ({ id: r.id, title: r.name }));
    case "BONUS_BUNDLE":
      return (
        await prisma.bonusBundle.findMany({ where, select: { id: true, name: true } })
      ).map((r) => ({ id: r.id, title: r.name }));
    case "WRITE":
      return (
        await prisma.writeGeneration.findMany({ where, select: { id: true, title: true } })
      ).map((r) => ({ id: r.id, title: r.title }));
    case "MEDIA":
      return (
        await prisma.generatedAsset.findMany({
          where,
          select: { id: true, kind: true, mimeType: true },
        })
      ).map((r) => ({ id: r.id, title: `${r.kind.toLowerCase()} (${r.mimeType})` }));
    default: {
      const never: never = kind;
      throw validationError(`Unsupported asset kind ${String(never)}`);
    }
  }
}

function mapAsset(
  a: Prisma.CampaignAssetGetPayload<object>,
  resource: ResourceSummary | undefined,
) {
  return {
    id: a.id,
    campaignId: a.campaignId,
    kind: a.kind as CampaignAssetKind,
    resourceId: a.resourceId,
    label: a.label,
    sortOrder: a.sortOrder,
    // False when the original resource was deleted after being attached.
    resourceAvailable: Boolean(resource),
    resourceTitle: resource?.title ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

export async function listCampaignAssets(userId: string, campaignId: string) {
  await getOwnedCampaign(userId, campaignId);
  const rows = await prisma.campaignAsset.findMany({
    where: { campaignId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const byKind = new Map<CampaignAssetKind, string[]>();
  for (const r of rows) {
    const list = byKind.get(r.kind as CampaignAssetKind) ?? [];
    list.push(r.resourceId);
    byKind.set(r.kind as CampaignAssetKind, list);
  }
  const resolved = new Map<string, ResourceSummary>();
  for (const [kind, ids] of byKind) {
    for (const r of await findOwnedResources(userId, kind, ids)) {
      resolved.set(`${kind}:${r.id}`, r);
    }
  }
  return rows.map((r) => mapAsset(r, resolved.get(`${r.kind}:${r.resourceId}`)));
}

function m2mRelation(kind: CampaignAssetKind) {
  switch (kind) {
    case "BONUS":
      return "bonuses" as const;
    case "THUMBNAIL":
      return "thumbnails" as const;
    case "BONUS_BUNDLE":
      return "bundles" as const;
    default:
      return null;
  }
}

export async function attachCampaignAsset(
  userId: string,
  campaignId: string,
  input: AttachCampaignAssetInput,
) {
  await getOwnedCampaign(userId, campaignId);
  const [resource] = await findOwnedResources(userId, input.kind, [input.resourceId]);
  if (!resource) {
    // Same response whether the resource is missing or owned by someone else.
    throw notFound(`${input.kind} resource not found`);
  }
  const duplicate = await prisma.campaignAsset.findUnique({
    where: {
      campaignId_kind_resourceId: {
        campaignId,
        kind: input.kind,
        resourceId: input.resourceId,
      },
    },
  });
  if (duplicate) {
    throw conflict("This resource is already attached to the campaign");
  }

  const relation = m2mRelation(input.kind);
  const created = await prisma.$transaction(async (tx) => {
    let sortOrder = input.sortOrder;
    if (sortOrder === undefined) {
      const last = await tx.campaignAsset.aggregate({
        where: { campaignId },
        _max: { sortOrder: true },
      });
      sortOrder = (last._max.sortOrder ?? -1) + 1;
    }
    const row = await tx.campaignAsset.create({
      data: {
        campaignId,
        kind: input.kind,
        resourceId: input.resourceId,
        label: input.label ?? null,
        sortOrder,
      },
    });
    if (relation) {
      await tx.campaign.update({
        where: { id: campaignId },
        data: { [relation]: { connect: { id: input.resourceId } } },
      });
    } else {
      // Touch updatedAt so list ordering reflects the change.
      await tx.campaign.update({ where: { id: campaignId }, data: {} });
    }
    await logActivity(
      tx,
      campaignId,
      userId,
      "asset_attached",
      `Attached ${input.kind} "${resource.title}"`,
      { kind: input.kind, resourceId: input.resourceId },
    );
    return row;
  });
  return mapAsset(created, resource);
}

export async function detachCampaignAsset(
  userId: string,
  campaignId: string,
  campaignAssetId: string,
) {
  await getOwnedCampaign(userId, campaignId);
  assertUuid(campaignAssetId, "Campaign asset");
  const link = await prisma.campaignAsset.findFirst({
    where: { id: campaignAssetId, campaignId },
  });
  if (!link) throw notFound("Campaign asset not found");

  const relation = m2mRelation(link.kind as CampaignAssetKind);
  await prisma.$transaction(async (tx) => {
    // Only the association row (and M2M join row) is removed; the original
    // landing page / bonus / thumbnail / etc. is never deleted.
    await tx.campaignAsset.delete({ where: { id: link.id } });
    if (relation) {
      await tx.campaign.update({
        where: { id: campaignId },
        data: { [relation]: { disconnect: { id: link.resourceId } } },
      });
    } else {
      await tx.campaign.update({ where: { id: campaignId }, data: {} });
    }
    await logActivity(
      tx,
      campaignId,
      userId,
      "asset_detached",
      `Detached ${link.kind}`,
      { kind: link.kind, resourceId: link.resourceId },
    );
  });
  return { detached: true as const, id: link.id };
}

// ---------------------------------------------------------------------------
// Readiness
// ---------------------------------------------------------------------------

export type ReadinessSeverity = "required" | "recommended" | "optional";

export async function getReadiness(userId: string, id: string) {
  const campaign = await getOwnedCampaign(userId, id);
  const assets = await listCampaignAssets(userId, id);
  const landingPages = assets.filter(
    (a) => a.kind === "LANDING_PAGE" && a.resourceAvailable,
  );

  const checks: Array<{
    key: string;
    label: string;
    severity: ReadinessSeverity;
    passed: boolean;
    message: string;
  }> = [
    {
      key: "name",
      label: "Campaign name",
      severity: "required",
      passed: campaign.name.trim().length > 0,
      message: campaign.name.trim() ? "Campaign has a name." : "Add a campaign name.",
    },
    {
      key: "link",
      label: "Affiliate or tracking URL",
      severity: "recommended",
      passed: Boolean(campaign.affiliateUrl || campaign.trackingUrl),
      message:
        campaign.affiliateUrl || campaign.trackingUrl
          ? "A destination link is configured."
          : "No affiliate URL or tracking URL is set; traffic cannot be sent to an offer yet.",
    },
    {
      key: "landingPage",
      label: "Landing page attached",
      severity: "optional",
      passed: landingPages.length > 0,
      message:
        landingPages.length > 0
          ? `${landingPages.length} landing page(s) attached.`
          : "No landing page is attached to this campaign.",
    },
  ];

  const failed = (severity: ReadinessSeverity) =>
    checks.filter((c) => c.severity === severity && !c.passed).map((c) => c.key);
  const missingRequired = failed("required");
  const missingRecommended = failed("recommended");
  const missingOptional = failed("optional");

  return {
    campaignId: id,
    status: campaign.status as CampaignStatus,
    /** True only when the minimum needed to activate is present (a name). */
    canActivate: missingRequired.length === 0,
    /** True only when no required or recommended items are missing. */
    ready: missingRequired.length === 0 && missingRecommended.length === 0,
    missingRequired,
    missingRecommended,
    missingOptional,
    checks,
    evaluatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Events + analytics
// ---------------------------------------------------------------------------

const ALL_EVENT_TYPES: CampaignEventType[] = [
  "VISIT",
  "LANDING_VIEW",
  "CLICK",
  "LEAD",
  "CONVERSION",
  "EMAIL_OPEN",
  "EMAIL_CLICK",
  "OTHER",
];

export async function recordEvent(
  userId: string,
  campaignId: string,
  input: RecordCampaignEventInput,
) {
  await getOwnedCampaign(userId, campaignId);
  const event = await prisma.campaignEvent.create({
    data: {
      campaignId,
      userId,
      eventType: input.eventType,
      source: input.source?.trim() || null,
      value:
        input.value === undefined || input.value === null
          ? null
          : new Prisma.Decimal(input.value),
      metadata: (input.metadata as Prisma.InputJsonValue | undefined) ?? undefined,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
    },
  });
  return {
    id: event.id,
    campaignId: event.campaignId,
    eventType: event.eventType as CampaignEventType,
    source: event.source,
    value: event.value ? Number(event.value) : null,
    occurredAt: event.occurredAt.toISOString(),
    createdAt: event.createdAt.toISOString(),
  };
}

export async function getAnalytics(
  userId: string,
  campaignId: string,
  query: CampaignAnalyticsQuery,
) {
  const campaign = await getOwnedCampaign(userId, campaignId);
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (from && to && to.getTime() < from.getTime()) {
    throw validationError("`to` must not be before `from`", { field: "to" });
  }

  const where: Prisma.CampaignEventWhereInput = { campaignId };
  if (from || to) {
    where.occurredAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  }

  const [byType, bySource, events] = await Promise.all([
    prisma.campaignEvent.groupBy({
      by: ["eventType"],
      where,
      _count: { _all: true },
      _sum: { value: true },
    }),
    prisma.campaignEvent.groupBy({
      by: ["source", "eventType"],
      where,
      _count: { _all: true },
    }),
    // Daily trend is bucketed in UTC. Select only the two needed columns.
    prisma.campaignEvent.findMany({
      where,
      select: { eventType: true, occurredAt: true },
      orderBy: { occurredAt: "asc" },
    }),
  ]);

  const counts = Object.fromEntries(ALL_EVENT_TYPES.map((t) => [t, 0])) as Record<
    CampaignEventType,
    number
  >;
  let totalEvents = 0;
  let conversionValue: number | null = null;
  for (const row of byType) {
    counts[row.eventType as CampaignEventType] = row._count._all;
    totalEvents += row._count._all;
    if (row.eventType === "CONVERSION" && row._count._all > 0) {
      conversionValue = row._sum.value ? Number(row._sum.value) : 0;
    }
  }

  const trendMap = new Map<string, Record<string, number>>();
  for (const e of events) {
    const day = e.occurredAt.toISOString().slice(0, 10);
    const bucket = trendMap.get(day) ?? { total: 0 };
    bucket.total = (bucket.total ?? 0) + 1;
    bucket[e.eventType] = (bucket[e.eventType] ?? 0) + 1;
    trendMap.set(day, bucket);
  }
  const trends = [...trendMap.entries()].map(([date, b]) => {
    const { total, ...rest } = b;
    return { date, total: total ?? 0, byType: rest };
  });

  const sourceMap = new Map<string, { total: number; byType: Record<string, number> }>();
  for (const row of bySource) {
    const key = row.source ?? "unattributed";
    const entry = sourceMap.get(key) ?? { total: 0, byType: {} };
    entry.total += row._count._all;
    entry.byType[row.eventType] = (entry.byType[row.eventType] ?? 0) + row._count._all;
    sourceMap.set(key, entry);
  }
  const sources = [...sourceMap.entries()]
    .map(([source, v]) => ({ source, total: v.total, byType: v.byType }))
    .sort((a, b) => b.total - a.total || a.source.localeCompare(b.source));

  const hasEvents = totalEvents > 0;
  return {
    campaignId,
    range: { from: from?.toISOString() ?? null, to: to?.toISOString() ?? null },
    totalEvents,
    counts,
    trends,
    sources,
    plannedTrafficSources: Array.isArray(campaign.trafficSources)
      ? (campaign.trafficSources as string[])
      : [],
    conversions: {
      count: counts.CONVERSION,
      // null when no CONVERSION events were recorded (never fabricated).
      value: conversionValue,
      conversionRate: counts.CLICK > 0 && counts.CONVERSION > 0 ? counts.CONVERSION / counts.CLICK : null,
      conversionRateFormula: "CONVERSION events / CLICK events",
    },
    tracking: {
      dataSource: "internal_events" as const,
      externalAffiliateTrackingConnected: false,
      hasEvents,
      conversionRevenueAvailable: counts.CONVERSION > 0 && conversionValue !== null,
      notes: [
        "No affiliate network is connected. Clicks, conversions and revenue from affiliate networks are NOT imported.",
        hasEvents
          ? "Figures reflect only events recorded through Campaign Studio's internal event tracking."
          : "No events have been recorded for this period, so no performance figures are available.",
        "Conversion and revenue figures appear only when CONVERSION events are explicitly recorded.",
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export async function listActivity(
  userId: string,
  campaignId: string,
  page = 1,
  pageSize = 20,
) {
  await getOwnedCampaign(userId, campaignId);
  const where = { campaignId };
  const [total, rows] = await Promise.all([
    prisma.campaignActivity.count({ where }),
    prisma.campaignActivity.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return {
    items: rows.map((a) => ({
      id: a.id,
      action: a.action,
      summary: a.summary,
      metadata: a.metadata,
      createdAt: a.createdAt.toISOString(),
    })),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
