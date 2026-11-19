/**
 * Local/staging ops helper — promote or demote a user role via DATABASE_URL.
 * Never expose over HTTP. Do not embed credentials in source.
 *
 * Usage:
 *   node apps/api/scripts/set-user-role.mjs <email> <USER|ADMIN>
 *
 * Loads apps/api/.env when present. Never prints secrets.
 */
import { config as loadDotenv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: path.join(apiRoot, ".env") });

const email = process.argv[2]?.trim().toLowerCase();
const role = process.argv[3]?.trim().toUpperCase();

if (!email || !role || !["USER", "ADMIN"].includes(role)) {
  console.error("Usage: node set-user-role.mjs <email> <USER|ADMIN>");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, email: true, role: true },
  });
  if (!user) {
    console.error("USER_NOT_FOUND");
    process.exit(2);
  }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { role },
    select: { email: true, role: true },
  });
  console.log(`ROLE_UPDATED email=${updated.email} role=${updated.role}`);
} finally {
  await prisma.$disconnect();
}
