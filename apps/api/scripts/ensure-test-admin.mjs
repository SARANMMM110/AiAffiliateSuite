/**
 * Ensures a local/dev test ADMIN account exists.
 * Never use these credentials in production.
 *
 *   node apps/api/scripts/ensure-test-admin.mjs
 */
import { config as loadDotenv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hash as argonHash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: path.join(apiRoot, ".env") });

const EMAIL =
  process.env.TEST_ADMIN_EMAIL?.trim().toLowerCase() ||
  "5dollarfriday54@gmail.com";
const PASSWORD = process.env.TEST_ADMIN_PASSWORD || "password";
const FULL_NAME = process.env.TEST_ADMIN_NAME || "Admin";

const ARGON_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

const prisma = new PrismaClient();

try {
  const passwordHash = await argonHash(PASSWORD, ARGON_OPTIONS);
  const existing = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        role: "ADMIN",
        isActive: true,
        passwordHash,
        fullName: FULL_NAME,
        planCode: existing.planCode ?? "UNLIMITED",
      },
    });
    console.log(`TEST_ADMIN_UPDATED email=${EMAIL} role=ADMIN`);
  } else {
    const created = await prisma.user.create({
      data: {
        email: EMAIL,
        passwordHash,
        fullName: FULL_NAME,
        role: "ADMIN",
        isActive: true,
        planCode: "UNLIMITED",
      },
    });
    await prisma.creditAccount.create({
      data: { userId: created.id, balance: 0 },
    });
    console.log(`TEST_ADMIN_CREATED email=${EMAIL} role=ADMIN`);
  }
  console.log("TEST_ADMIN_READY");
} finally {
  await prisma.$disconnect();
}
