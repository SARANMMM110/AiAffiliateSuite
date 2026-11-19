import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { enqueueJob } from "../../services/jobs/job.service.js";
import {
  getMarketingDeliveryProvider,
  isLiveDeliveryEnabled,
} from "../../services/email/delivery.registry.js";
import {
  sendViaSmtp,
  smtpConfigReady,
} from "../../services/email/smtp.transport.js";
import { badRequest, notFound } from "../../utils/errors.js";
import {
  createUnsubscribeToken,
  marketingEligibility,
  renderPersonalization,
} from "./email.utils.js";

export async function queueMarketingSend(input: {
  userId: string;
  subscriberId: string;
  campaignId?: string;
  automationId?: string;
  enrollmentId?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  idempotencyKey: string;
}) {
  const existing = await prisma.emailDelivery.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) return existing;

  const subscriber = await prisma.subscriber.findFirst({
    where: { id: input.subscriberId, userId: input.userId },
  });
  if (!subscriber) throw notFound("Subscriber not found");

  const eligibility = marketingEligibility(subscriber);
  if (!eligibility.ok) {
    throw badRequest(`Subscriber not eligible for marketing: ${eligibility.reason}`);
  }

  const unsubToken = createUnsubscribeToken();
  const delivery = await prisma.emailDelivery.create({
    data: {
      userId: input.userId,
      subscriberId: input.subscriberId,
      campaignId: input.campaignId,
      automationId: input.automationId,
      enrollmentId: input.enrollmentId,
      channel: "marketing",
      status: "QUEUED",
      subject: input.subject,
      htmlContent: input.htmlContent,
      textContent: input.textContent,
      providerKey: getMarketingDeliveryProvider().key,
      idempotencyKey: input.idempotencyKey,
      unsubscribeToken: unsubToken,
    },
  });

  await enqueueJob({
    userId: input.userId,
    type: "EMAIL_SEND",
    resourceType: "email_delivery",
    resourceId: delivery.id,
    idempotencyKey: `email-send:${delivery.id}`,
    payload: {
      deliveryId: delivery.id,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
    },
    maxAttempts: 3,
  });

  return delivery;
}

export async function processEmailSendJob(payload: {
  deliveryId: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}) {
  const delivery = await prisma.emailDelivery.findUnique({
    where: { id: payload.deliveryId },
    include: { subscriber: true },
  });
  if (!delivery) throw new Error("Delivery not found");
  if (
    delivery.status === "ACCEPTED" ||
    delivery.status === "DELIVERED" ||
    delivery.status === "CANCELLED"
  ) {
    return { skipped: true, status: delivery.status };
  }

  // If parent campaign was paused/cancelled after queueing, do not send.
  if (delivery.campaignId) {
    const campaign = await prisma.emailCampaign.findUnique({
      where: { id: delivery.campaignId },
      select: { status: true },
    });
    if (
      campaign &&
      (campaign.status === "CANCELLED" || campaign.status === "PAUSED")
    ) {
      await prisma.emailDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "CANCELLED",
          lastError: `Campaign ${campaign.status.toLowerCase()} before send`,
        },
      });
      return { skipped: true, reason: `campaign_${campaign.status.toLowerCase()}` };
    }
  }

  // Re-check suppression / consent immediately before send (fresh read).
  const fresh = await prisma.subscriber.findUnique({
    where: { id: delivery.subscriberId },
  });
  if (!fresh) {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: { status: "CANCELLED", lastError: "Subscriber missing" },
    });
    return { skipped: true, reason: "subscriber_missing" };
  }
  const eligibility = marketingEligibility(fresh);
  if (!eligibility.ok) {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "CANCELLED",
        lastError: `Suppressed before send: ${eligibility.reason}`,
      },
    });
    return { skipped: true, reason: eligibility.reason };
  }

  const cfg = env();
  const provider = getMarketingDeliveryProvider();
  const userSettings = await prisma.emailDeliverySettings.findUnique({
    where: { userId: delivery.userId },
  });

  // If live is disabled and someone selected smtp, refuse rather than fake success as live.
  if (
    cfg.EMAIL_MARKETING_PROVIDER === "smtp" &&
    !isLiveDeliveryEnabled()
  ) {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        lastError: "Live delivery disabled",
        attemptCount: { increment: 1 },
      },
    });
    throw new Error("Live delivery disabled");
  }

  const fromName =
    payload.fromName ??
    userSettings?.fromName ??
    cfg.SMTP_FROM_NAME ??
    "AI Affiliate Suite";
  const fromEmail =
    payload.fromEmail ?? userSettings?.fromEmail ?? cfg.SMTP_FROM_EMAIL;
  const replyTo =
    payload.replyTo ?? userSettings?.replyToEmail ?? undefined;

  const baseUrl = cfg.API_URL.replace(/\/$/, "");
  const unsubUrl = `${baseUrl}/api/public/email/unsubscribe/${delivery.unsubscribeToken}`;
  const vars = {
    "subscriber.firstName": fresh.firstName ?? "",
    "subscriber.lastName": fresh.lastName ?? "",
    "subscriber.email": fresh.email,
    "sender.name": fromName,
    unsubscribe_url: unsubUrl,
  };

  const subject = renderPersonalization(delivery.subject, vars);
  const html = renderPersonalization(delivery.htmlContent, vars);
  const text = renderPersonalization(delivery.textContent, vars);

  await prisma.emailDelivery.update({
    where: { id: delivery.id },
    data: { status: "SENDING", attemptCount: { increment: 1 } },
  });

  const outbound = {
    to: delivery.subscriber.email,
    subject,
    html,
    text,
    fromName,
    fromEmail: fromEmail ?? undefined,
    replyTo: replyTo ?? undefined,
    idempotencyKey: delivery.idempotencyKey,
    headers: {
      "List-Unsubscribe": `<${unsubUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };

  // Prefer per-user Email Setup SMTP when host + password are saved.
  const userSmtpReady =
    smtpConfigReady({
      host: userSettings?.smtpHost ?? "",
      port: userSettings?.smtpPort ?? 587,
    }) && Boolean(userSettings?.smtpPassword?.trim());

  const result = userSmtpReady
    ? await sendViaSmtp(
        {
          host: userSettings!.smtpHost!,
          port: userSettings!.smtpPort ?? 587,
          username: userSettings!.smtpUsername,
          password: userSettings!.smtpPassword,
          encryption: userSettings!.smtpEncryption,
        },
        outbound,
      )
    : await provider.send(outbound);

  const providerKey = userSmtpReady ? "smtp" : provider.key;

  if (!result.ok) {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: result.permanent ? "REJECTED" : "FAILED",
        lastError: result.error,
        providerKey,
      },
    });
    if (result.permanent) {
      return { failed: true, permanent: true, error: result.error };
    }
    throw new Error(result.error);
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "ACCEPTED",
        providerMessageId: result.providerMessageId,
        providerKey,
        sentAt: now,
      },
    }),
    prisma.emailEvent.create({
      data: {
        deliveryId: delivery.id,
        type: "ACCEPTED",
        providerEventId: `accepted:${result.providerMessageId}`,
        meta: { provider: providerKey },
      },
    }),
  ]);

  // Mock provider also emits a synthetic delivered event for analytics demos.
  if (providerKey === "mock") {
    await prisma.$transaction([
      prisma.emailDelivery.update({
        where: { id: delivery.id },
        data: { status: "DELIVERED", deliveredAt: now },
      }),
      prisma.emailEvent.create({
        data: {
          deliveryId: delivery.id,
          type: "DELIVERED",
          providerEventId: `delivered:${result.providerMessageId}`,
        },
      }),
    ]);
  }

  return { ok: true, providerMessageId: result.providerMessageId, providerKey };
}

export async function processUnsubscribeToken(token: string) {
  const delivery = await prisma.emailDelivery.findUnique({
    where: { unsubscribeToken: token },
    include: { subscriber: true },
  });
  if (!delivery) throw notFound("Unsubscribe link is invalid");

  const sub = delivery.subscriber;
  if (sub.status === "UNSUBSCRIBED" && !sub.marketingConsent) {
    return { unsubscribed: true as const, already: true as const };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.subscriber.update({
      where: { id: sub.id },
      data: {
        marketingConsent: false,
        status: "UNSUBSCRIBED",
        unsubscribedAt: now,
        unsubscribeSource: "one_click",
      },
    }),
    prisma.consentEvent.create({
      data: {
        userId: sub.userId,
        subscriberId: sub.id,
        type: "MARKETING",
        action: "WITHDRAWN",
        source: "unsubscribe_link",
        method: "one_click",
        evidence: `delivery:${delivery.id}`,
      },
    }),
    prisma.emailEvent.create({
      data: {
        deliveryId: delivery.id,
        type: "UNSUBSCRIBED",
        providerEventId: `unsub:${delivery.id}:${randomUUID()}`,
      },
    }),
  ]);

  return { unsubscribed: true as const, already: false as const };
}

export async function ingestProviderWebhook(input: {
  secret?: string;
  providerEventId: string;
  providerMessageId?: string;
  type:
    | "ACCEPTED"
    | "DELIVERED"
    | "DEFERRED"
    | "BOUNCED"
    | "COMPLAINED"
    | "REJECTED"
    | "OPENED"
    | "CLICKED";
  meta?: Record<string, unknown>;
}) {
  const expected = env().EMAIL_WEBHOOK_SECRET?.trim();
  // Fail closed: unauthenticated webhook mutation is unsafe.
  if (!expected) {
    throw badRequest(
      "Webhook processing is disabled until EMAIL_WEBHOOK_SECRET is configured",
    );
  }
  if (input.secret !== expected) {
    throw badRequest("Invalid webhook secret");
  }

  const existing = await prisma.emailEvent.findUnique({
    where: { providerEventId: input.providerEventId },
  });
  if (existing) return { duplicate: true as const };

  const delivery = input.providerMessageId
    ? await prisma.emailDelivery.findFirst({
        where: { providerMessageId: input.providerMessageId },
        include: { subscriber: true },
      })
    : null;
  if (!delivery) throw notFound("Delivery not found for webhook");

  await prisma.emailEvent.create({
    data: {
      deliveryId: delivery.id,
      type: input.type,
      providerEventId: input.providerEventId,
      meta: (input.meta ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  if (input.type === "DELIVERED") {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: { status: "DELIVERED", deliveredAt: new Date() },
    });
  }
  if (input.type === "BOUNCED") {
    await prisma.$transaction([
      prisma.emailDelivery.update({
        where: { id: delivery.id },
        data: { status: "BOUNCED" },
      }),
      prisma.subscriber.update({
        where: { id: delivery.subscriberId },
        data: {
          status: "BOUNCED",
          marketingConsent: false,
          suppressedAt: new Date(),
          suppressReason: "bounce",
        },
      }),
    ]);
  }
  if (input.type === "COMPLAINED") {
    await prisma.$transaction([
      prisma.emailDelivery.update({
        where: { id: delivery.id },
        data: { status: "COMPLAINED" },
      }),
      prisma.subscriber.update({
        where: { id: delivery.subscriberId },
        data: {
          status: "COMPLAINED",
          marketingConsent: false,
          suppressedAt: new Date(),
          suppressReason: "complaint",
        },
      }),
    ]);
  }
  if (input.type === "REJECTED") {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: { status: "REJECTED" },
    });
  }
  if (input.type === "DEFERRED") {
    await prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: { status: "DEFERRED" },
    });
  }

  return { ok: true as const };
}

export async function trackClick(input: {
  token: string;
  url: string;
}) {
  const delivery = await prisma.emailDelivery.findUnique({
    where: { unsubscribeToken: input.token },
  });
  if (!delivery) throw notFound("Invalid tracking token");

  let parsed: URL;
  try {
    parsed = new URL(input.url);
  } catch {
    throw badRequest("Invalid URL");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw badRequest("Unsupported URL scheme");
  }

  await prisma.emailEvent.create({
    data: {
      deliveryId: delivery.id,
      type: "CLICKED",
      providerEventId: `click:${delivery.id}:${randomUUID()}`,
      meta: { url: parsed.toString() },
    },
  });

  return { redirectTo: parsed.toString() };
}

export async function trackOpen(token: string) {
  const delivery = await prisma.emailDelivery.findUnique({
    where: { unsubscribeToken: token },
  });
  if (!delivery) throw notFound("Invalid tracking token");
  await prisma.emailEvent.create({
    data: {
      deliveryId: delivery.id,
      type: "OPENED",
      providerEventId: `open:${delivery.id}:${randomUUID()}`,
    },
  });
  return { ok: true as const };
}
