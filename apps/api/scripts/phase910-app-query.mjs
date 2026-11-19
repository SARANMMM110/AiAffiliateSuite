import { PrismaClient } from "@prisma/client";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}
// Never print the URL.
const prisma = new PrismaClient();
try {
  const users = await prisma.user.count();
  const jobs = await prisma.backgroundJob.count();
  const raw = await prisma.$queryRaw`SELECT 1::int AS ok`;
  console.log(`APP_QUERY_USER_COUNT=${users}`);
  console.log(`APP_QUERY_JOB_COUNT=${jobs}`);
  console.log(`APP_RAW_OK=${JSON.stringify(raw)}`);
} finally {
  await prisma.$disconnect();
}
