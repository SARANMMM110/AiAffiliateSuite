import { prisma } from "../../database/prisma.js";
import { conflict, notFound } from "../../utils/errors.js";

export async function createTag(userId: string, name: string) {
  try {
    return await prisma.emailTag.create({
      data: { userId, name: name.trim() },
    });
  } catch {
    throw conflict("A tag with this name already exists");
  }
}

export async function listTags(userId: string) {
  const rows = await prisma.emailTag.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    include: { _count: { select: { subscribers: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    subscriberCount: r._count.subscribers,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function renameTag(userId: string, id: string, name: string) {
  const tag = await prisma.emailTag.findFirst({ where: { id, userId } });
  if (!tag) throw notFound("Tag not found");
  try {
    return await prisma.emailTag.update({
      where: { id },
      data: { name: name.trim() },
    });
  } catch {
    throw conflict("A tag with this name already exists");
  }
}

export async function deleteTag(userId: string, id: string) {
  const tag = await prisma.emailTag.findFirst({ where: { id, userId } });
  if (!tag) throw notFound("Tag not found");
  await prisma.emailTag.delete({ where: { id } });
  return { deleted: true as const };
}

export async function assignTags(
  userId: string,
  subscriberId: string,
  tagIds: string[],
) {
  const sub = await prisma.subscriber.findFirst({
    where: { id: subscriberId, userId },
  });
  if (!sub) throw notFound("Subscriber not found");
  let added = 0;
  for (const tagId of tagIds) {
    const tag = await prisma.emailTag.findFirst({ where: { id: tagId, userId } });
    if (!tag) continue;
    const existing = await prisma.subscriberTag.findUnique({
      where: { subscriberId_tagId: { subscriberId, tagId } },
    });
    if (existing) continue;
    await prisma.subscriberTag.create({ data: { subscriberId, tagId } });
    added += 1;
  }
  return { added };
}

export async function removeTag(
  userId: string,
  subscriberId: string,
  tagId: string,
) {
  await prisma.subscriberTag.deleteMany({
    where: {
      subscriberId,
      tagId,
      subscriber: { userId },
      tag: { userId },
    },
  });
  return { removed: true as const };
}
