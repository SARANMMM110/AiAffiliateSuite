import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
try {
  const [
    users,
    subscribers,
    campaigns,
    deliveries,
    settings,
    forms,
  ] = await Promise.all([
    p.user.count(),
    p.subscriber.count(),
    p.emailCampaign.count(),
    p.emailDelivery.count(),
    p.emailDeliverySettings.count(),
    p.subscriptionForm.count(),
  ]);

  const sampleSettings = await p.emailDeliverySettings.findMany({
    select: {
      fromEmail: true,
      smtpHost: true,
      smtpUsername: true,
      smtpPassword: true,
      updatedAt: true,
    },
  });

  const sampleSubs = await p.subscriber.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    select: {
      email: true,
      status: true,
      marketingConsent: true,
      createdAt: true,
    },
  });

  console.log(
    JSON.stringify(
      {
        counts: {
          users,
          subscribers,
          campaigns,
          deliveries,
          settings,
          forms,
        },
        settings: sampleSettings.map((s) => ({
          fromEmail: s.fromEmail,
          smtpHost: s.smtpHost,
          smtpUsername: s.smtpUsername,
          smtpPasswordSet: Boolean(s.smtpPassword),
          updatedAt: s.updatedAt,
        })),
        recentSubscribers: sampleSubs,
      },
      null,
      2,
    ),
  );
} finally {
  await p.$disconnect();
}
