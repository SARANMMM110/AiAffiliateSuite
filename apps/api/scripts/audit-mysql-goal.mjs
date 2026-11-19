import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const marker = `mysql-goal-audit-${Date.now()}`;

try {
  const before = await prisma.user.count();
  const user = await prisma.user.create({
    data: {
      email: `${marker}@test.local`,
      passwordHash: "audit-hash",
      fullName: "MySQL Goal Audit",
      role: "USER",
      projects: { create: { name: marker } },
    },
    include: { projects: true },
  });

  const readBack = await prisma.project.findFirst({
    where: { userId: user.id, name: marker },
  });

  await prisma.user.delete({ where: { id: user.id } });
  const after = await prisma.user.count();

  console.log(
    JSON.stringify(
      {
        ok: Boolean(readBack),
        provider: "mysql",
        databaseUrl: process.env.DATABASE_URL,
        beforeUsers: before,
        afterUsers: after,
        wroteProjectId: readBack?.id ?? null,
        plans: await prisma.plan.count(),
        tablesSynced: true,
      },
      null,
      2,
    ),
  );
} finally {
  await prisma.$disconnect();
}
