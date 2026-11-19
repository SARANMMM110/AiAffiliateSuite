import { prisma } from "../../database/prisma.js";
import { notFound } from "../../utils/errors.js";

function rate(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Number(((numerator / denominator) * 100).toFixed(2));
}

export async function getEmailOverview(
  userId: string,
  range?: { from?: Date; to?: Date },
) {
  const createdAt =
    range?.from || range?.to
      ? {
          ...(range.from ? { gte: range.from } : {}),
          ...(range.to ? { lte: range.to } : {}),
        }
      : undefined;

  const [
    totalSubscribers,
    activeSubscribers,
    unsubscribed,
    suppressed,
    lists,
    campaigns,
    deliveries,
    automations,
    enrollmentsActive,
  ] = await Promise.all([
    prisma.subscriber.count({ where: { userId } }),
    prisma.subscriber.count({ where: { userId, status: "ACTIVE" } }),
    prisma.subscriber.count({ where: { userId, status: "UNSUBSCRIBED" } }),
    prisma.subscriber.count({
      where: {
        userId,
        OR: [
          { status: "SUPPRESSED" },
          { status: "BOUNCED" },
          { status: "COMPLAINED" },
        ],
      },
    }),
    prisma.emailList.count({ where: { userId } }),
    prisma.emailCampaign.count({ where: { userId } }),
    prisma.emailDelivery.count({
      where: { userId, ...(createdAt ? { createdAt } : {}) },
    }),
    prisma.emailAutomation.count({ where: { userId } }),
    prisma.automationEnrollment.count({
      where: { status: "ACTIVE", automation: { userId } },
    }),
  ]);

  const newSubscribers = await prisma.subscriber.count({
    where: { userId, ...(createdAt ? { createdAt } : {}) },
  });

  return {
    subscribers: {
      total: totalSubscribers,
      active: activeSubscribers,
      unsubscribed,
      suppressed,
      newInRange: newSubscribers,
    },
    lists,
    campaigns,
    deliveriesInRange: deliveries,
    automations,
    activeEnrollments: enrollmentsActive,
  };
}

export async function getCampaignAnalytics(userId: string, campaignId: string) {
  const campaign = await prisma.emailCampaign.findFirst({
    where: { id: campaignId, userId },
  });
  if (!campaign) throw notFound("Campaign not found");

  const recipients = await prisma.emailCampaignRecipient.count({
    where: { campaignId },
  });
  const excluded = await prisma.emailCampaignRecipient.count({
    where: { campaignId, excludedReason: { not: null } },
  });
  const deliveries = await prisma.emailDelivery.findMany({
    where: { campaignId, userId },
    select: { id: true, status: true },
  });
  const deliveryIds = deliveries.map((d) => d.id);

  const countType = async (type: string) =>
    deliveryIds.length === 0
      ? 0
      : prisma.emailEvent.count({
          where: { type: type as never, deliveryId: { in: deliveryIds } },
        });

  const uniqueType = async (type: string) => {
    if (deliveryIds.length === 0) return 0;
    const rows = await prisma.emailEvent.findMany({
      where: { type: type as never, deliveryId: { in: deliveryIds } },
      select: { deliveryId: true },
      distinct: ["deliveryId"],
    });
    return rows.length;
  };

  const queued = deliveries.filter((d) => d.status === "QUEUED").length;
  const accepted = await countType("ACCEPTED");
  const delivered = await countType("DELIVERED");
  const bounced = await countType("BOUNCED");
  const complained = await countType("COMPLAINED");
  const unsubscribed = await countType("UNSUBSCRIBED");
  const opens = await countType("OPENED");
  const clicks = await countType("CLICKED");
  const uniqueOpens = await uniqueType("OPENED");
  const uniqueClicks = await uniqueType("CLICKED");
  const uniqueDelivered = await uniqueType("DELIVERED");

  return {
    campaignId,
    name: campaign.name,
    status: campaign.status,
    recipients,
    excluded,
    queued,
    accepted,
    delivered,
    uniqueDelivered,
    bounced,
    complained,
    unsubscribed,
    opens,
    uniqueOpens,
    clicks,
    uniqueClicks,
    rates: {
      // Acceptance is not delivery.
      deliveryRate: rate(uniqueDelivered, Math.max(accepted, 1)),
      openRate: rate(uniqueOpens, uniqueDelivered),
      clickRate: rate(uniqueClicks, uniqueDelivered),
      bounceRate: rate(bounced, Math.max(accepted, 1)),
      unsubscribeRate: rate(unsubscribed, uniqueDelivered),
    },
    limitations: [
      "Open tracking can be inflated or blocked by privacy proxies.",
      "Provider acceptance is not confirmed delivery.",
      "Unavailable provider events appear as zero, not estimated.",
    ],
  };
}

export async function getSubscriberGrowth(
  userId: string,
  from?: Date,
  to?: Date,
) {
  const subscribers = await prisma.subscriber.findMany({
    where: {
      userId,
      createdAt: {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      },
    },
    select: { createdAt: true, status: true },
    orderBy: { createdAt: "asc" },
  });

  const byDay = new Map<string, { newSubs: number; unsubs: number }>();
  for (const s of subscribers) {
    const day = s.createdAt.toISOString().slice(0, 10);
    const row = byDay.get(day) ?? { newSubs: 0, unsubs: 0 };
    row.newSubs += 1;
    byDay.set(day, row);
  }

  const unsubs = await prisma.subscriber.findMany({
    where: {
      userId,
      unsubscribedAt: {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      },
    },
    select: { unsubscribedAt: true },
  });
  for (const s of unsubs) {
    if (!s.unsubscribedAt) continue;
    const day = s.unsubscribedAt.toISOString().slice(0, 10);
    const row = byDay.get(day) ?? { newSubs: 0, unsubs: 0 };
    row.unsubs += 1;
    byDay.set(day, row);
  }

  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));
}

export async function getAutomationAnalytics(userId: string, automationId: string) {
  const automation = await prisma.emailAutomation.findFirst({
    where: { id: automationId, userId },
  });
  if (!automation) throw notFound("Automation not found");

  const [enrolled, active, completed, cancelled, failedExec, emailsSent] =
    await Promise.all([
      prisma.automationEnrollment.count({ where: { automationId } }),
      prisma.automationEnrollment.count({
        where: { automationId, status: "ACTIVE" },
      }),
      prisma.automationEnrollment.count({
        where: { automationId, status: "COMPLETED" },
      }),
      prisma.automationEnrollment.count({
        where: { automationId, status: "CANCELLED" },
      }),
      prisma.automationExecution.count({
        where: { status: "failed", enrollment: { automationId } },
      }),
      prisma.emailDelivery.count({ where: { automationId, userId } }),
    ]);

  return {
    automationId,
    name: automation.name,
    status: automation.status,
    enrolled,
    active,
    completed,
    cancelled,
    failedSteps: failedExec,
    emailsSent,
  };
}

export async function getTagDistribution(userId: string) {
  const tags = await prisma.emailTag.findMany({
    where: { userId },
    include: { _count: { select: { subscribers: true } } },
    orderBy: { name: "asc" },
  });
  return tags.map((t) => ({
    id: t.id,
    name: t.name,
    subscriberCount: t._count.subscribers,
  }));
}
