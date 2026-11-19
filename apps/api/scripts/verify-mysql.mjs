import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const [plans, users, projects, lists, settings] = await Promise.all([
  prisma.plan.count(),
  prisma.user.count(),
  prisma.project.count(),
  prisma.emailList.count(),
  prisma.emailDeliverySettings.count(),
]);

console.log(
  JSON.stringify(
    {
      ok: true,
      plans,
      users,
      projects,
      lists,
      settings,
      urlHost: process.env.DATABASE_URL?.replace(/:[^:@/]+@/, "@"),
    },
    null,
    2,
  ),
);

await prisma.$disconnect();
