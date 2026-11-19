/**
 * Ensures temporary local/dev login accounts (admin + user).
 * Never use these credentials in production.
 *
 *   node apps/api/scripts/ensure-temp-logins.mjs
 */
import { config as loadDotenv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hash as argonHash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: path.join(apiRoot, ".env") });
loadDotenv({ path: path.join(apiRoot, "..", "..", ".env") });

const ARGON_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

const TEMP_CREDITS = 5_000;

const ACCOUNTS = [
  {
    email:
      process.env.TEST_ADMIN_EMAIL?.trim().toLowerCase() ||
      "5dollarfriday54@gmail.com",
    password: process.env.TEST_ADMIN_PASSWORD || "password",
    fullName: process.env.TEST_ADMIN_NAME || "Admin",
    role: "ADMIN",
    planCode: "UNLIMITED",
  },
  {
    email: process.env.TEST_USER_EMAIL?.trim().toLowerCase() || "user@test.local",
    password: process.env.TEST_USER_PASSWORD || "UserTest123!",
    fullName: process.env.TEST_USER_NAME || "Temp User",
    role: "USER",
    planCode: "UNLIMITED",
  },
];

const prisma = new PrismaClient();

async function ensurePlan(code) {
  const existing = await prisma.plan.findUnique({ where: { code } });
  if (existing) return existing;
  return prisma.plan.create({
    data: {
      code,
      tier: code.startsWith("AGENCY") || code === "WHITELABEL" ? "TIER_2" : "TIER_1",
      name: code === "UNLIMITED" ? "Unlimited" : code,
      description: `${code} plan (temp login seed)`,
      monthlyCredits: TEMP_CREDITS,
      sortOrder: 99,
      isActive: true,
    },
  });
}

async function upsertAccount(account) {
  const passwordHash = await argonHash(account.password, ARGON_OPTIONS);
  const plan = await ensurePlan(account.planCode);

  const existing = await prisma.user.findUnique({ where: { email: account.email } });
  let user;
  if (existing) {
    user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        role: account.role,
        isActive: true,
        passwordHash,
        fullName: account.fullName,
        planCode: plan.code,
        planId: plan.id,
      },
    });
    console.log(`TEMP_${account.role}_UPDATED email=${account.email}`);
  } else {
    user = await prisma.user.create({
      data: {
        email: account.email,
        passwordHash,
        fullName: account.fullName,
        role: account.role,
        isActive: true,
        planCode: plan.code,
        planId: plan.id,
      },
    });
    console.log(`TEMP_${account.role}_CREATED email=${account.email}`);
  }

  const credit = await prisma.creditAccount.upsert({
    where: { userId: user.id },
    create: { userId: user.id, balance: TEMP_CREDITS },
    update: { balance: TEMP_CREDITS },
  });

  return {
    email: account.email,
    password: account.password,
    role: account.role,
    fullName: account.fullName,
    credits: credit.balance,
  };
}

try {
  const results = [];
  for (const account of ACCOUNTS) {
    results.push(await upsertAccount(account));
  }

  console.log("TEMP_LOGINS_READY");
  for (const r of results) {
    console.log(
      JSON.stringify({
        role: r.role,
        email: r.email,
        password: r.password,
        fullName: r.fullName,
        credits: r.credits,
      }),
    );
  }
} finally {
  await prisma.$disconnect();
}
