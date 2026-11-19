import type {
  CreateSubscriberInput,
  UpdateSubscriberInput,
  SegmentDefinition,
} from "@aas/shared";
import { SegmentDefinitionSchema } from "@aas/shared";
import { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { badRequest, conflict, notFound } from "../../utils/errors.js";
import {
  marketingEligibility,
  normalizeEmail,
  segmentToWhere,
} from "./email.utils.js";

function mapSubscriber(row: {
  id: string;
  email: string;
  emailNormalized: string;
  firstName: string | null;
  lastName: string | null;
  status: string;
  source: string | null;
  customFields: unknown;
  marketingConsent: boolean;
  consentAt: Date | null;
  consentSource: string | null;
  consentMethod: string | null;
  unsubscribedAt: Date | null;
  unsubscribeSource: string | null;
  suppressedAt: Date | null;
  suppressReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  tags?: Array<{ tag: { id: string; name: string } }>;
  listMembers?: Array<{ list: { id: string; name: string } }>;
}) {
  return {
    id: row.id,
    email: row.email,
    emailNormalized: row.emailNormalized,
    firstName: row.firstName,
    lastName: row.lastName,
    status: row.status,
    source: row.source,
    customFields: row.customFields,
    marketingConsent: row.marketingConsent,
    consentAt: row.consentAt?.toISOString() ?? null,
    consentSource: row.consentSource,
    consentMethod: row.consentMethod,
    unsubscribedAt: row.unsubscribedAt?.toISOString() ?? null,
    unsubscribeSource: row.unsubscribeSource,
    suppressedAt: row.suppressedAt?.toISOString() ?? null,
    suppressReason: row.suppressReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    tags: row.tags?.map((t) => t.tag) ?? [],
    lists: row.listMembers?.map((m) => m.list) ?? [],
    marketingEligible: marketingEligibility(row).ok,
  };
}

async function requireOwnedSubscriber(userId: string, id: string) {
  const row = await prisma.subscriber.findFirst({ where: { id, userId } });
  if (!row) throw notFound("Subscriber not found");
  return row;
}

export async function createSubscriber(
  userId: string,
  input: CreateSubscriberInput,
) {
  const emailNormalized = normalizeEmail(input.email);
  const existing = await prisma.subscriber.findUnique({
    where: { userId_emailNormalized: { userId, emailNormalized } },
  });
  if (existing) throw conflict("A subscriber with this email already exists");

  const marketingConsent = input.marketingConsent === true;
  const created = await prisma.$transaction(async (tx) => {
    const sub = await tx.subscriber.create({
      data: {
        userId,
        email: input.email.trim(),
        emailNormalized,
        firstName: input.firstName,
        lastName: input.lastName,
        source: input.source ?? "manual",
        customFields: (input.customFields ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
        marketingConsent,
        consentAt: marketingConsent ? new Date() : null,
        consentSource: marketingConsent
          ? (input.consentSource ?? "manual")
          : null,
        consentMethod: marketingConsent
          ? (input.consentMethod ?? "manual_add")
          : null,
      },
    });

    if (marketingConsent) {
      await tx.consentEvent.create({
        data: {
          userId,
          subscriberId: sub.id,
          type: "MARKETING",
          action: "GRANTED",
          source: input.consentSource ?? "manual",
          method: input.consentMethod ?? "manual_add",
        },
      });
    }

    for (const listId of input.listIds ?? []) {
      const list = await tx.emailList.findFirst({ where: { id: listId, userId } });
      if (!list) throw badRequest("Invalid listId");
      await tx.emailListMember.create({
        data: { listId, subscriberId: sub.id },
      });
    }
    for (const tagId of input.tagIds ?? []) {
      const tag = await tx.emailTag.findFirst({ where: { id: tagId, userId } });
      if (!tag) throw badRequest("Invalid tagId");
      await tx.subscriberTag.create({
        data: { tagId, subscriberId: sub.id },
      });
    }

    return sub;
  });

  return getSubscriber(userId, created.id);
}

export async function listSubscribers(
  userId: string,
  query: {
    page: number;
    pageSize: number;
    q?: string;
    status?: string;
    tagId?: string;
    listId?: string;
  },
) {
  const where: Record<string, unknown> = { userId };
  if (query.status) where.status = query.status;
  if (query.q) {
    where.OR = [
      { email: { contains: query.q } },
      { firstName: { contains: query.q } },
      { lastName: { contains: query.q } },
    ];
  }
  if (query.tagId) {
    where.tags = { some: { tagId: query.tagId } };
  }
  if (query.listId) {
    where.listMembers = { some: { listId: query.listId } };
  }

  const [total, rows] = await Promise.all([
    prisma.subscriber.count({ where }),
    prisma.subscriber.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        tags: { include: { tag: true } },
        listMembers: { include: { list: true } },
      },
    }),
  ]);

  const subscriberIds = rows.map((r) => r.id);
  const openEvents =
    subscriberIds.length === 0
      ? []
      : await prisma.emailEvent.findMany({
          where: {
            type: "OPENED",
            delivery: { userId, subscriberId: { in: subscriberIds } },
          },
          select: { delivery: { select: { subscriberId: true } } },
        });
  const openCounts = new Map<string, number>();
  for (const ev of openEvents) {
    const id = ev.delivery.subscriberId;
    openCounts.set(id, (openCounts.get(id) ?? 0) + 1);
  }

  return {
    items: rows.map((row) => ({
      ...mapSubscriber(row),
      totalOpens: openCounts.get(row.id) ?? 0,
    })),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getSubscriber(userId: string, id: string) {
  const row = await prisma.subscriber.findFirst({
    where: { id, userId },
    include: {
      tags: { include: { tag: true } },
      listMembers: { include: { list: true } },
    },
  });
  if (!row) throw notFound("Subscriber not found");
  return mapSubscriber(row);
}

export async function updateSubscriber(
  userId: string,
  id: string,
  input: UpdateSubscriberInput,
) {
  await requireOwnedSubscriber(userId, id);
  let emailNormalized: string | undefined;
  if (input.email) {
    emailNormalized = normalizeEmail(input.email);
    const clash = await prisma.subscriber.findFirst({
      where: {
        userId,
        emailNormalized,
        NOT: { id },
      },
    });
    if (clash) throw conflict("A subscriber with this email already exists");
  }

  // Manual status → SUPPRESSED/UNSUBSCRIBED must not silently grant marketing later via list alone.
  const data: Record<string, unknown> = {
    firstName: input.firstName === undefined ? undefined : input.firstName,
    lastName: input.lastName === undefined ? undefined : input.lastName,
    source: input.source === undefined ? undefined : input.source,
    customFields:
      input.customFields === undefined
        ? undefined
        : input.customFields === null
          ? Prisma.JsonNull
          : (input.customFields as Prisma.InputJsonValue),
    status: input.status,
  };
  if (input.email) {
    data.email = input.email.trim();
    data.emailNormalized = emailNormalized;
  }

  await prisma.subscriber.update({ where: { id }, data });
  return getSubscriber(userId, id);
}

export async function deleteSubscriber(userId: string, id: string) {
  await requireOwnedSubscriber(userId, id);
  await prisma.subscriber.delete({ where: { id } });
  return { deleted: true as const };
}

/** Remove bounced / complained / suppressed contacts from the list. */
export async function cleanSubscriberList(userId: string) {
  const result = await prisma.subscriber.deleteMany({
    where: {
      userId,
      status: { in: ["BOUNCED", "COMPLAINED", "SUPPRESSED"] },
    },
  });
  return { deleted: result.count };
}

export async function setMarketingConsent(
  userId: string,
  subscriberId: string,
  input: {
    marketingConsent: boolean;
    source?: string;
    method?: string;
    evidence?: string;
    ipAddress?: string;
    userAgent?: string;
  },
) {
  const sub = await requireOwnedSubscriber(userId, subscriberId);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    if (input.marketingConsent) {
      // Cannot re-grant marketing if permanently suppressed/bounced/complained without admin clear.
      if (
        sub.status === "BOUNCED" ||
        sub.status === "COMPLAINED" ||
        sub.status === "SUPPRESSED"
      ) {
        throw badRequest(
          "Cannot grant marketing consent while subscriber is bounced, complained, or suppressed",
        );
      }
      await tx.subscriber.update({
        where: { id: subscriberId },
        data: {
          marketingConsent: true,
          consentAt: now,
          consentSource: input.source ?? "manual",
          consentMethod: input.method ?? "api",
          status: "ACTIVE",
          unsubscribedAt: null,
          unsubscribeSource: null,
        },
      });
      await tx.consentEvent.create({
        data: {
          userId,
          subscriberId,
          type: "MARKETING",
          action: sub.marketingConsent ? "UPDATED" : "GRANTED",
          source: input.source,
          method: input.method,
          evidence: input.evidence,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        },
      });
    } else {
      await tx.subscriber.update({
        where: { id: subscriberId },
        data: {
          marketingConsent: false,
          status: "UNSUBSCRIBED",
          unsubscribedAt: now,
          unsubscribeSource: input.source ?? "manual",
        },
      });
      await tx.consentEvent.create({
        data: {
          userId,
          subscriberId,
          type: "MARKETING",
          action: "WITHDRAWN",
          source: input.source,
          method: input.method,
          evidence: input.evidence,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        },
      });
    }
  });

  return getSubscriber(userId, subscriberId);
}

export async function previewSegment(
  userId: string,
  definitionRaw: unknown,
  limit = 25,
) {
  const definition = SegmentDefinitionSchema.parse(
    definitionRaw,
  ) as SegmentDefinition;
  const where = {
    userId,
    ...segmentToWhere(definition, userId),
  };
  const [total, rows] = await Promise.all([
    prisma.subscriber.count({ where }),
    prisma.subscriber.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        tags: { include: { tag: true } },
        listMembers: { include: { list: true } },
      },
    }),
  ]);
  return { total, items: rows.map(mapSubscriber) };
}

export async function resolveAudienceSubscriberIds(
  userId: string,
  audience: {
    listIds?: string[];
    segmentIds?: string[];
    tagIds?: string[];
    subscriberIds?: string[];
  },
): Promise<string[]> {
  const sets: string[][] = [];

  if (audience.subscriberIds?.length) {
    const owned = await prisma.subscriber.findMany({
      where: { userId, id: { in: audience.subscriberIds } },
      select: { id: true },
    });
    sets.push(owned.map((s) => s.id));
  }
  if (audience.listIds?.length) {
    const members = await prisma.emailListMember.findMany({
      where: { listId: { in: audience.listIds }, list: { userId } },
      select: { subscriberId: true },
    });
    sets.push(members.map((m) => m.subscriberId));
  }
  if (audience.tagIds?.length) {
    const tagged = await prisma.subscriberTag.findMany({
      where: { tagId: { in: audience.tagIds }, tag: { userId } },
      select: { subscriberId: true },
    });
    sets.push(tagged.map((t) => t.subscriberId));
  }
  if (audience.segmentIds?.length) {
    for (const segmentId of audience.segmentIds) {
      const segment = await prisma.emailSegment.findFirst({
        where: { id: segmentId, userId },
      });
      if (!segment) throw badRequest("Invalid segmentId");
      const definition = SegmentDefinitionSchema.parse(segment.definition);
      const matched = await prisma.subscriber.findMany({
        where: { userId, ...segmentToWhere(definition, userId) },
        select: { id: true },
      });
      sets.push(matched.map((s) => s.id));
    }
  }

  if (sets.length === 0) return [];
  const union = new Set<string>();
  for (const ids of sets) for (const id of ids) union.add(id);
  return [...union];
}
