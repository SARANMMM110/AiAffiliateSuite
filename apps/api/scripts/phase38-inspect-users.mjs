import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function maskEmail(email) {
  const [local, domain] = String(email).split("@");
  if (!domain) return "***";
  const keep = Math.min(2, local.length);
  return `${local.slice(0, keep)}***@${domain}`;
}

try {
  const users = await prisma.user.findMany({
    take: 30,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
      creditAccount: { select: { id: true, balance: true } },
      _count: { select: { writeGenerations: true } },
    },
  });

  console.log(`COUNT=${users.length}`);
  for (const u of users) {
    console.log(
      JSON.stringify({
        idPrefix: u.id.slice(0, 8),
        emailMasked: maskEmail(u.email),
        role: u.role,
        balance: u.creditAccount?.balance ?? null,
        creditAccountIdPrefix: u.creditAccount?.id?.slice(0, 8) ?? null,
        writeCount: u._count.writeGenerations,
        createdAt: u.createdAt.toISOString(),
      }),
    );
  }
} catch (err) {
  console.error("ERR", err?.message ?? err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
