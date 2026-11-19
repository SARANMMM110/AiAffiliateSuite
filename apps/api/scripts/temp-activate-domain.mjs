import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const HOSTNAME = "brand.demo.local";

try {
  const preferredEmails = ["user@test.local", "m3emp110@gmail.com"];
  let owner = null;
  for (const email of preferredEmails) {
    owner = await prisma.user.findFirst({
      where: { email },
      select: { id: true, email: true, planCode: true },
    });
    if (owner) break;
  }
  if (!owner) {
    owner =
      (await prisma.user.findFirst({
        where: { planCode: "WHITELABEL" },
        orderBy: { createdAt: "asc" },
        select: { id: true, email: true, planCode: true },
      })) ??
      (await prisma.user.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true, email: true, planCode: true },
      }));
  }

  if (!owner) {
    console.error("No users found");
    process.exit(1);
  }

  if (owner.planCode !== "WHITELABEL") {
    await prisma.user.update({
      where: { id: owner.id },
      data: { planCode: "WHITELABEL" },
    });
    console.log(`Upgraded ${owner.email} to WHITELABEL`);
  }

  const existing = await prisma.whitelabelDomain.findFirst({
    where: { hostname: HOSTNAME },
  });

  const domain = existing
    ? await prisma.whitelabelDomain.update({
        where: { id: existing.id },
        data: {
          ownerUserId: owner.id,
          status: "ACTIVE",
          verifiedAt: new Date(),
          lastVerifyError: null,
          brandName: existing.brandName ?? "Nova Creators",
          tagline: existing.tagline ?? "Agency OS",
          primaryColor: existing.primaryColor ?? "#0EA5E9",
          secondaryColor: existing.secondaryColor ?? "#F59E0B",
          loginHeadline: existing.loginHeadline ?? "Welcome to Nova",
          salesHeadline: existing.salesHeadline ?? "Nova Creators",
        },
      })
    : await prisma.whitelabelDomain.create({
        data: {
          ownerUserId: owner.id,
          hostname: HOSTNAME,
          status: "ACTIVE",
          verifiedAt: new Date(),
          verifyToken: `temp-${Date.now()}`,
          brandName: "Nova Creators",
          tagline: "Agency OS",
          primaryColor: "#0EA5E9",
          secondaryColor: "#F59E0B",
          loginHeadline: "Welcome to Nova",
          salesHeadline: "Nova Creators",
        },
      });

  // Ensure only this hostname is ACTIVE for the owner (cleaner testing)
  await prisma.whitelabelDomain.updateMany({
    where: {
      ownerUserId: owner.id,
      id: { not: domain.id },
      status: "ACTIVE",
    },
    data: { status: "DISABLED" },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        owner: owner.email,
        domain: {
          id: domain.id,
          hostname: domain.hostname,
          status: domain.status,
          brandName: domain.brandName,
        },
      },
      null,
      2,
    ),
  );
} finally {
  await prisma.$disconnect();
}
