import type { CreateEmailListInput } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { conflict, notFound } from "../../utils/errors.js";

async function requireList(userId: string, id: string) {
  const list = await prisma.emailList.findFirst({ where: { id, userId } });
  if (!list) throw notFound("List not found");
  return list;
}

export async function createList(userId: string, input: CreateEmailListInput) {
  try {
    return await prisma.emailList.create({
      data: {
        userId,
        name: input.name.trim(),
        description: input.description,
      },
    });
  } catch {
    throw conflict("A list with this name already exists");
  }
}

export async function listLists(userId: string) {
  const rows = await prisma.emailList.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { members: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    subscriberCount: r._count.members,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function getList(userId: string, id: string) {
  const list = await prisma.emailList.findFirst({
    where: { id, userId },
    include: { _count: { select: { members: true } } },
  });
  if (!list) throw notFound("List not found");
  return {
    id: list.id,
    name: list.name,
    description: list.description,
    subscriberCount: list._count.members,
    createdAt: list.createdAt.toISOString(),
    updatedAt: list.updatedAt.toISOString(),
  };
}

export async function updateList(
  userId: string,
  id: string,
  input: Partial<CreateEmailListInput>,
) {
  await requireList(userId, id);
  try {
    const updated = await prisma.emailList.update({
      where: { id },
      data: {
        name: input.name?.trim(),
        description: input.description,
      },
      include: { _count: { select: { members: true } } },
    });
    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      subscriberCount: updated._count.members,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  } catch {
    throw conflict("A list with this name already exists");
  }
}

export async function deleteList(userId: string, id: string) {
  await requireList(userId, id);
  // Cascade removes memberships only — subscribers remain.
  await prisma.emailList.delete({ where: { id } });
  return { deleted: true as const };
}

export async function addListMembers(
  userId: string,
  listId: string,
  subscriberIds: string[],
) {
  await requireList(userId, listId);
  const owned = await prisma.subscriber.findMany({
    where: { userId, id: { in: subscriberIds } },
    select: { id: true },
  });
  const ownedIds = owned.map((s) => s.id);
  let added = 0;
  for (const subscriberId of ownedIds) {
    const existing = await prisma.emailListMember.findUnique({
      where: { listId_subscriberId: { listId, subscriberId } },
    });
    if (existing) continue;
    await prisma.emailListMember.create({
      data: { listId, subscriberId },
    });
    added += 1;
  }
  return { added, skipped: subscriberIds.length - added };
}

export async function removeListMember(
  userId: string,
  listId: string,
  subscriberId: string,
) {
  await requireList(userId, listId);
  await prisma.emailListMember.deleteMany({
    where: { listId, subscriberId, subscriber: { userId } },
  });
  return { removed: true as const };
}
