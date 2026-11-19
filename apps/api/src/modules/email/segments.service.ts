import type { CreateSegmentInput, SegmentDefinition } from "@aas/shared";
import { SegmentDefinitionSchema } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { conflict, notFound } from "../../utils/errors.js";
import { previewSegment } from "./subscribers.service.js";

export async function createSegment(userId: string, input: CreateSegmentInput) {
  const definition = SegmentDefinitionSchema.parse(input.definition);
  try {
    const row = await prisma.emailSegment.create({
      data: {
        userId,
        name: input.name.trim(),
        description: input.description,
        definition,
      },
    });
    return serialize(row);
  } catch {
    throw conflict("A segment with this name already exists");
  }
}

export async function listSegments(userId: string) {
  const rows = await prisma.emailSegment.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
  return rows.map(serialize);
}

export async function getSegment(userId: string, id: string) {
  const row = await prisma.emailSegment.findFirst({ where: { id, userId } });
  if (!row) throw notFound("Segment not found");
  return serialize(row);
}

export async function updateSegment(
  userId: string,
  id: string,
  input: Partial<CreateSegmentInput>,
) {
  const existing = await prisma.emailSegment.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Segment not found");
  const definition = input.definition
    ? SegmentDefinitionSchema.parse(input.definition)
    : undefined;
  try {
    const row = await prisma.emailSegment.update({
      where: { id },
      data: {
        name: input.name?.trim(),
        description: input.description,
        definition,
      },
    });
    return serialize(row);
  } catch {
    throw conflict("A segment with this name already exists");
  }
}

export async function deleteSegment(userId: string, id: string) {
  const existing = await prisma.emailSegment.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Segment not found");
  await prisma.emailSegment.delete({ where: { id } });
  return { deleted: true as const };
}

export async function previewSavedSegment(userId: string, id: string) {
  const segment = await getSegment(userId, id);
  return previewSegment(userId, segment.definition);
}

function serialize(row: {
  id: string;
  name: string;
  description: string | null;
  definition: unknown;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    definition: row.definition as SegmentDefinition,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
