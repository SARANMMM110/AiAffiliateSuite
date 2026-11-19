import type {
  CreateBonusBundleInput,
  UpdateBonusBundleInput,
} from "@aas/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { decimalToNumber } from "./bonus.service.js";

const bundleInclude = {
  items: {
    orderBy: { sortOrder: "asc" as const },
    include: {
      bonus: {
        select: {
          id: true,
          name: true,
          shortDescription: true,
          coverImageUrl: true,
          bonusValue: true,
          bonusType: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.BonusBundleInclude;

type BundleRow = Prisma.BonusBundleGetPayload<{ include: typeof bundleInclude }>;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mapBundle(b: BundleRow) {
  const sumOfBonusValues = round2(
    b.items.reduce((sum, i) => sum + (decimalToNumber(i.bonus.bonusValue) ?? 0), 0),
  );
  const displayedValue = decimalToNumber(b.displayedValue);
  return {
    id: b.id,
    name: b.name,
    description: b.description,
    status: b.status,
    displayedValue,
    /** Clear side-by-side of computed vs. user-entered marketing value. */
    valueBreakdown: { sumOfBonusValues, displayedValue },
    bonusCount: b.items.length,
    items: b.items.map((i) => ({
      id: i.id,
      bonusId: i.bonusId,
      sortOrder: i.sortOrder,
      bonus: {
        id: i.bonus.id,
        name: i.bonus.name,
        shortDescription: i.bonus.shortDescription,
        coverImageUrl: i.bonus.coverImageUrl,
        bonusValue: decimalToNumber(i.bonus.bonusValue),
        bonusType: i.bonus.bonusType,
        status: i.bonus.status,
      },
    })),
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

async function requireOwnedBundle(bundleId: string, userId: string) {
  const bundle = await prisma.bonusBundle.findUnique({
    where: { id: bundleId },
    select: { id: true, userId: true },
  });
  if (!bundle) throw notFound("Bundle not found");
  if (bundle.userId !== userId) throw forbidden("You do not own this bundle");
  return bundle;
}

async function loadBundle(bundleId: string) {
  const row = await prisma.bonusBundle.findUnique({
    where: { id: bundleId },
    include: bundleInclude,
  });
  if (!row) throw notFound("Bundle not found");
  return mapBundle(row);
}

/** Dedupe (keeping first occurrence order) and verify the user owns every bonus. */
async function resolveOwnedBonusIds(userId: string, bonusIds: string[]) {
  const ids = [...new Set(bonusIds)];
  if (ids.length === 0) return ids;
  const bonuses = await prisma.bonus.findMany({
    where: { id: { in: ids } },
    select: { id: true, userId: true },
  });
  if (bonuses.length !== ids.length) throw notFound("Bonus not found");
  if (bonuses.some((b) => b.userId !== userId)) {
    throw forbidden("You do not own one or more bonuses");
  }
  return ids;
}

function itemRows(bundleId: string, bonusIds: string[]) {
  return bonusIds.map((bonusId, index) => ({
    bundleId,
    bonusId,
    sortOrder: index,
  }));
}

export async function listBundles(userId: string) {
  const rows = await prisma.bonusBundle.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: bundleInclude,
  });
  return rows.map(mapBundle);
}

export async function createBundle(
  userId: string,
  input: CreateBonusBundleInput,
) {
  const bonusIds = await resolveOwnedBonusIds(userId, input.bonusIds ?? []);
  const created = await prisma.bonusBundle.create({
    data: {
      userId,
      name: input.name,
      description: input.description ?? null,
      displayedValue: input.displayedValue ?? null,
      status: "DRAFT",
      items: { create: bonusIds.map((bonusId, sortOrder) => ({ bonusId, sortOrder })) },
    },
    select: { id: true },
  });
  return loadBundle(created.id);
}

export async function getBundle(bundleId: string, userId: string) {
  await requireOwnedBundle(bundleId, userId);
  return loadBundle(bundleId);
}

export async function updateBundle(
  bundleId: string,
  userId: string,
  input: UpdateBonusBundleInput,
) {
  await requireOwnedBundle(bundleId, userId);
  const { bonusIds, ...fields } = input;
  const ids = bonusIds ? await resolveOwnedBonusIds(userId, bonusIds) : null;

  await prisma.$transaction(async (tx) => {
    await tx.bonusBundle.update({ where: { id: bundleId }, data: fields });
    if (ids) {
      await tx.bonusBundleItem.deleteMany({ where: { bundleId } });
      if (ids.length > 0) {
        await tx.bonusBundleItem.createMany({ data: itemRows(bundleId, ids) });
      }
    }
  });
  return loadBundle(bundleId);
}

export async function deleteBundle(bundleId: string, userId: string) {
  await requireOwnedBundle(bundleId, userId);
  await prisma.bonusBundle.delete({ where: { id: bundleId } });
  return { id: bundleId, deleted: true };
}

/** Replace the bundle's bonuses with this ordered list. */
export async function setBundleBonuses(
  bundleId: string,
  userId: string,
  bonusIds: string[],
) {
  await requireOwnedBundle(bundleId, userId);
  const ids = await resolveOwnedBonusIds(userId, bonusIds);
  await prisma.$transaction(async (tx) => {
    await tx.bonusBundleItem.deleteMany({ where: { bundleId } });
    if (ids.length > 0) {
      await tx.bonusBundleItem.createMany({ data: itemRows(bundleId, ids) });
    }
    await tx.bonusBundle.update({
      where: { id: bundleId },
      data: { updatedAt: new Date() },
    });
  });
  return loadBundle(bundleId);
}

/** Reorder existing items; the list must contain exactly the current bonuses. */
export async function reorderBundle(
  bundleId: string,
  userId: string,
  bonusIds: string[],
) {
  await requireOwnedBundle(bundleId, userId);
  const ids = [...new Set(bonusIds)];
  const current = await prisma.bonusBundleItem.findMany({
    where: { bundleId },
    select: { bonusId: true },
  });
  const currentSet = new Set(current.map((c) => c.bonusId));
  if (
    ids.length !== bonusIds.length ||
    ids.length !== currentSet.size ||
    ids.some((id) => !currentSet.has(id))
  ) {
    throw badRequest(
      "bonusIds must contain exactly the bonuses currently in the bundle, without duplicates",
    );
  }
  await prisma.$transaction([
    ...ids.map((bonusId, sortOrder) =>
      prisma.bonusBundleItem.update({
        where: { bundleId_bonusId: { bundleId, bonusId } },
        data: { sortOrder },
      }),
    ),
    prisma.bonusBundle.update({
      where: { id: bundleId },
      data: { updatedAt: new Date() },
    }),
  ]);
  return loadBundle(bundleId);
}

export async function publishBundle(bundleId: string, userId: string) {
  await requireOwnedBundle(bundleId, userId);
  await prisma.bonusBundle.update({
    where: { id: bundleId },
    data: { status: "PUBLISHED" },
  });
  return loadBundle(bundleId);
}

export async function unpublishBundle(bundleId: string, userId: string) {
  await requireOwnedBundle(bundleId, userId);
  await prisma.bonusBundle.update({
    where: { id: bundleId },
    data: { status: "DRAFT" },
  });
  return loadBundle(bundleId);
}

export async function archiveBundle(bundleId: string, userId: string) {
  await requireOwnedBundle(bundleId, userId);
  await prisma.bonusBundle.update({
    where: { id: bundleId },
    data: { status: "ARCHIVED" },
  });
  return loadBundle(bundleId);
}
