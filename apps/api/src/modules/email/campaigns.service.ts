import type { CreateEmailCampaignInput } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { enqueueJob } from "../../services/jobs/job.service.js";
import { badRequest, notFound } from "../../utils/errors.js";
import {
  marketingEligibility,
  sanitizeEmailHtml,
  unsupportedPersonalizationVars,
} from "./email.utils.js";
import { resolveAudienceSubscriberIds } from "./subscribers.service.js";
import { queueMarketingSend } from "./delivery.service.js";

const UNSUBSCRIBE_FOOTER_HTML =
  '<p style="font-size:12px;color:#666"><a href="{{unsubscribe_url}}">Unsubscribe</a></p>';
const UNSUBSCRIBE_FOOTER_TEXT = "Unsubscribe: {{unsubscribe_url}}";

function withStoredCompliance(html: string, text: string) {
  const safeHtml = sanitizeEmailHtml(html);
  const htmlOut =
    safeHtml.includes("{{unsubscribe_url}}") || /unsubscribe/i.test(safeHtml)
      ? safeHtml
      : `${safeHtml}\n${UNSUBSCRIBE_FOOTER_HTML}`;
  const textOut =
    text.includes("{{unsubscribe_url}}") || /unsubscribe/i.test(text)
      ? text
      : `${text}\n${UNSUBSCRIBE_FOOTER_TEXT}`;
  return { html: htmlOut, text: textOut };
}

const TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["SCHEDULED", "QUEUED", "CANCELLED"],
  SCHEDULED: ["QUEUED", "CANCELLED", "DRAFT", "PAUSED"],
  QUEUED: ["SENDING", "CANCELLED", "PAUSED"],
  SENDING: ["COMPLETED", "FAILED", "PAUSED", "CANCELLED"],
  PAUSED: ["QUEUED", "CANCELLED", "DRAFT"],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: ["DRAFT"],
};

function assertTransition(from: string, to: string) {
  if (!TRANSITIONS[from]?.includes(to)) {
    throw badRequest(`Invalid campaign transition ${from} → ${to}`);
  }
}

function validateContent(input: {
  subject: string;
  htmlContent: string;
  textContent: string;
}) {
  const bad = [
    ...unsupportedPersonalizationVars(input.subject),
    ...unsupportedPersonalizationVars(input.htmlContent),
    ...unsupportedPersonalizationVars(input.textContent),
  ];
  if (bad.length) {
    throw badRequest(`Unsupported personalization: ${[...new Set(bad)].join(", ")}`);
  }
  if (
    !input.htmlContent.includes("{{unsubscribe_url}}") &&
    !/unsubscribe/i.test(input.htmlContent)
  ) {
    throw badRequest("Campaign HTML must include unsubscribe");
  }
}

export async function createCampaign(
  userId: string,
  input: CreateEmailCampaignInput,
) {
  const { assertFeatureEnabled } = await import("../plans/plan-limits.js");
  await assertFeatureEnabled(userId, "emailAutomation", "Email automation");

  validateContent(input);
  const { html, text } = withStoredCompliance(
    input.htmlContent,
    input.textContent,
  );
  return prisma.emailCampaign.create({
    data: {
      userId,
      name: input.name,
      subject: input.subject,
      previewText: input.previewText,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
      htmlContent: html,
      textContent: text,
      audience: input.audience ?? {},
      timezone: input.timezone ?? "UTC",
    },
  });
}

export async function listCampaigns(
  userId: string,
  opts?: { status?: string; q?: string },
) {
  return prisma.emailCampaign.findMany({
    where: {
      userId,
      ...(opts?.status ? { status: opts.status as never } : {}),
      ...(opts?.q
        ? { name: { contains: opts.q } }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getCampaign(userId: string, id: string) {
  const row = await prisma.emailCampaign.findFirst({ where: { id, userId } });
  if (!row) throw notFound("Campaign not found");
  return row;
}

export async function updateCampaign(
  userId: string,
  id: string,
  input: Partial<CreateEmailCampaignInput>,
) {
  const existing = await getCampaign(userId, id);
  if (!["DRAFT", "SCHEDULED", "PAUSED"].includes(existing.status)) {
    throw badRequest("Only draft/scheduled/paused campaigns can be edited");
  }
  const nextHtml = input.htmlContent ?? existing.htmlContent;
  const nextText = input.textContent ?? existing.textContent;
  if (input.subject || input.htmlContent || input.textContent) {
    validateContent({
      subject: input.subject ?? existing.subject,
      htmlContent: nextHtml,
      textContent: nextText,
    });
  }
  const stored =
    input.htmlContent || input.textContent
      ? withStoredCompliance(nextHtml, nextText)
      : null;
  return prisma.emailCampaign.update({
    where: { id },
    data: {
      name: input.name,
      subject: input.subject,
      previewText: input.previewText,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
      htmlContent: stored?.html,
      textContent: stored?.text,
      audience: input.audience,
      timezone: input.timezone,
    },
  });
}

export async function deleteCampaign(userId: string, id: string) {
  const existing = await getCampaign(userId, id);
  if (existing.status !== "DRAFT") {
    throw badRequest("Only draft campaigns can be deleted");
  }
  await prisma.emailCampaign.delete({ where: { id } });
  return { deleted: true as const };
}

export async function duplicateCampaign(userId: string, id: string) {
  const existing = await getCampaign(userId, id);
  return prisma.emailCampaign.create({
    data: {
      userId,
      name: `${existing.name} (Copy)`,
      subject: existing.subject,
      previewText: existing.previewText,
      fromName: existing.fromName,
      fromEmail: existing.fromEmail,
      replyTo: existing.replyTo,
      htmlContent: existing.htmlContent,
      textContent: existing.textContent,
      audience: existing.audience as object,
      timezone: existing.timezone,
      status: "DRAFT",
    },
  });
}

export async function estimateAudience(userId: string, campaignId: string) {
  const campaign = await getCampaign(userId, campaignId);
  const audience = (campaign.audience ?? {}) as {
    listIds?: string[];
    segmentIds?: string[];
    tagIds?: string[];
    subscriberIds?: string[];
  };
  const ids = await resolveAudienceSubscriberIds(userId, audience);
  const subs = await prisma.subscriber.findMany({
    where: { userId, id: { in: ids } },
  });

  let eligible = 0;
  let unsubscribed = 0;
  let suppressed = 0;
  let invalid = 0;
  for (const s of subs) {
    if (!s.email.includes("@")) {
      invalid += 1;
      continue;
    }
    const el = marketingEligibility(s);
    if (el.ok) eligible += 1;
    else if (el.reason === "unsubscribed") unsubscribed += 1;
    else suppressed += 1;
  }

  return {
    totalMatching: subs.length,
    eligible,
    unsubscribed,
    suppressed,
    invalid,
    estimatedRecipients: eligible,
  };
}

export async function scheduleCampaign(
  userId: string,
  id: string,
  scheduledAt: Date,
  timezone: string,
) {
  const campaign = await getCampaign(userId, id);
  assertTransition(campaign.status, "SCHEDULED");
  if (scheduledAt.getTime() <= Date.now() - 60_000) {
    throw badRequest("scheduledAt must be in the future");
  }
  await estimateAndValidate(userId, campaign);

  return prisma.emailCampaign.update({
    where: { id },
    data: {
      status: "SCHEDULED",
      scheduledAt,
      timezone,
    },
  });
}

export async function queueCampaignNow(userId: string, id: string) {
  const campaign = await getCampaign(userId, id);
  if (!["DRAFT", "SCHEDULED", "PAUSED"].includes(campaign.status)) {
    throw badRequest("Campaign cannot be queued from current status");
  }
  assertTransition(
    campaign.status === "DRAFT" ? "DRAFT" : campaign.status,
    campaign.status === "DRAFT" ? "QUEUED" : "QUEUED",
  );
  await estimateAndValidate(userId, campaign);

  // When live SMTP is not enabled, still queue — the delivery registry falls
  // back to the mock provider so local/dev sends keep working.

  const updated = await prisma.emailCampaign.update({
    where: { id },
    data: { status: "QUEUED", startedAt: new Date() },
  });

  await enqueueJob({
    userId,
    type: "EMAIL_CAMPAIGN_DISPATCH",
    resourceType: "email_campaign",
    resourceId: id,
    idempotencyKey: `email-campaign-dispatch:${id}:${updated.updatedAt.toISOString()}`,
    payload: { campaignId: id },
    maxAttempts: 1,
  });

  return updated;
}

async function estimateAndValidate(
  userId: string,
  campaign: { id: string; subject: string; htmlContent: string; textContent: string },
) {
  validateContent(campaign);
  const estimate = await estimateAudience(userId, campaign.id);
  if (estimate.estimatedRecipients < 1) {
    throw badRequest("No eligible recipients for this campaign");
  }
  return estimate;
}

export async function cancelCampaign(userId: string, id: string) {
  const campaign = await getCampaign(userId, id);
  assertTransition(campaign.status, "CANCELLED");
  return prisma.emailCampaign.update({
    where: { id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });
}

export async function pauseCampaign(userId: string, id: string) {
  const campaign = await getCampaign(userId, id);
  assertTransition(campaign.status, "PAUSED");
  return prisma.emailCampaign.update({
    where: { id },
    data: { status: "PAUSED" },
  });
}

export async function processCampaignDispatch(campaignId: string) {
  const campaign = await prisma.emailCampaign.findUnique({
    where: { id: campaignId },
  });
  if (!campaign) throw new Error("Campaign not found");
  if (campaign.status === "CANCELLED" || campaign.status === "PAUSED") {
    return { skipped: true, status: campaign.status };
  }

  await prisma.emailCampaign.update({
    where: { id: campaignId },
    data: { status: "SENDING" },
  });

  const audience = (campaign.audience ?? {}) as {
    listIds?: string[];
    segmentIds?: string[];
    tagIds?: string[];
    subscriberIds?: string[];
  };
  const ids = await resolveAudienceSubscriberIds(campaign.userId, audience);
  const unique = [...new Set(ids)];

  let queued = 0;
  let excluded = 0;
  for (const subscriberId of unique) {
    // Re-check pause/cancel between recipients so mid-flight stop is honored.
    const live = await prisma.emailCampaign.findUnique({
      where: { id: campaignId },
      select: { status: true },
    });
    if (
      live &&
      (live.status === "CANCELLED" || live.status === "PAUSED")
    ) {
      return {
        skipped: true,
        status: live.status,
        queued,
        excluded,
        stoppedEarly: true,
      };
    }

    const sub = await prisma.subscriber.findFirst({
      where: { id: subscriberId, userId: campaign.userId },
    });
    if (!sub) continue;
    const el = marketingEligibility(sub);
    await prisma.emailCampaignRecipient.upsert({
      where: {
        campaignId_subscriberId: { campaignId, subscriberId },
      },
      create: {
        campaignId,
        subscriberId,
        excludedReason: el.ok ? null : el.reason,
      },
      update: {
        excludedReason: el.ok ? null : el.reason,
      },
    });
    if (!el.ok) {
      excluded += 1;
      continue;
    }
    await queueMarketingSend({
      userId: campaign.userId,
      subscriberId,
      campaignId,
      subject: campaign.subject,
      htmlContent: campaign.htmlContent,
      textContent: campaign.textContent,
      fromName: campaign.fromName ?? undefined,
      fromEmail: campaign.fromEmail ?? undefined,
      replyTo: campaign.replyTo ?? undefined,
      idempotencyKey: `campaign:${campaignId}:subscriber:${subscriberId}`,
    });
    queued += 1;
  }

  await prisma.emailCampaign.update({
    where: { id: campaignId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  return { queued, excluded };
}

/** Owner-scoped delivery rows for a campaign (includes unsubscribe token for support tooling). */
export async function listCampaignDeliveries(userId: string, campaignId: string) {
  const campaign = await prisma.emailCampaign.findFirst({
    where: { id: campaignId, userId },
  });
  if (!campaign) throw notFound("Campaign not found");

  const items = await prisma.emailDelivery.findMany({
    where: { userId, campaignId },
    select: {
      id: true,
      status: true,
      subscriberId: true,
      unsubscribeToken: true,
      providerMessageId: true,
      lastError: true,
      sentAt: true,
      deliveredAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return { items, campaignId };
}

/** Called by worker for due scheduled campaigns. */
export async function dispatchDueScheduledCampaigns() {
  const due = await prisma.emailCampaign.findMany({
    where: {
      status: "SCHEDULED",
      scheduledAt: { lte: new Date() },
    },
    take: 20,
  });
  for (const c of due) {
    await prisma.emailCampaign.update({
      where: { id: c.id },
      data: { status: "QUEUED", startedAt: new Date() },
    });
    await enqueueJob({
      userId: c.userId,
      type: "EMAIL_CAMPAIGN_DISPATCH",
      resourceType: "email_campaign",
      resourceId: c.id,
      idempotencyKey: `email-campaign-dispatch:${c.id}:scheduled`,
      payload: { campaignId: c.id },
      maxAttempts: 1,
    });
  }
  return { dispatched: due.length };
}
