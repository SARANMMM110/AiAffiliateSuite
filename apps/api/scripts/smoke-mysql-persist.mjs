import { createHash, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const email = `mysql-smoke-${randomUUID().slice(0, 8)}@test.local`;
const passwordHash = createHash("sha256").update("smoke").digest("hex");

try {
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: "MySQL Smoke",
      role: "USER",
      planCode: "PERSONAL",
      creditAccount: { create: { balance: 100 } },
      projects: {
        create: {
          name: "Smoke Project",
          description: "MySQL persistence check",
        },
      },
      emailLists: {
        create: {
          name: "Smoke List",
          description: "MySQL list",
        },
      },
      emailDeliverySettings: {
        create: {
          fromName: "Smoke",
          fromEmail: email,
          replyToEmail: email,
        },
      },
    },
    include: {
      creditAccount: true,
      projects: true,
      emailLists: true,
      emailDeliverySettings: true,
    },
  });

  const subscriber = await prisma.subscriber.create({
    data: {
      userId: user.id,
      email: "sub@test.local",
      emailNormalized: "sub@test.local",
      firstName: "Sub",
      marketingConsent: true,
      status: "ACTIVE",
      listMembers: {
        create: {
          listId: user.emailLists[0].id,
        },
      },
    },
  });

  const reloaded = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      creditAccount: true,
      projects: true,
      emailLists: { include: { members: true } },
      emailDeliverySettings: true,
      subscribers: true,
    },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        userId: reloaded?.id,
        plans: await prisma.plan.count(),
        projects: reloaded?.projects.length,
        lists: reloaded?.emailLists.length,
        members: reloaded?.emailLists[0]?.members.length,
        subscribers: reloaded?.subscribers.length,
        settingsFrom: reloaded?.emailDeliverySettings?.fromEmail,
        creditBalance: reloaded?.creditAccount?.balance,
        subscriberId: subscriber.id,
      },
      null,
      2,
    ),
  );

  await prisma.subscriber.delete({ where: { id: subscriber.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("cleaned up smoke rows");
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
