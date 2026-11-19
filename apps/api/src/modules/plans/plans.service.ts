import type { Plan as SharedPlan, PlanCode } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { notFound } from "../../utils/errors.js";
import { PLAN_CATALOG } from "./plan-catalog.js";

export async function seedPlans() {
  for (const plan of PLAN_CATALOG) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      create: {
        code: plan.code,
        tier: plan.tier,
        name: plan.name,
        description: plan.description,
        seatLimit: plan.seatLimit,
        monthlyCredits: plan.monthlyCredits,
        allowsCustomDomain: plan.allowsCustomDomain,
        allowsSubUsers: plan.allowsSubUsers,
        sortOrder: plan.sortOrder,
        features: plan.features,
      },
      update: {
        // Keep operator-edited monthlyCredits — catalog only seeds create defaults.
        tier: plan.tier,
        name: plan.name,
        description: plan.description,
        seatLimit: plan.seatLimit,
        allowsCustomDomain: plan.allowsCustomDomain,
        allowsSubUsers: plan.allowsSubUsers,
        sortOrder: plan.sortOrder,
        features: plan.features,
        isActive: true,
      },
    });
  }
}

export function toSharedPlan(plan: {
  id: string;
  code: PlanCode;
  tier: SharedPlan["tier"];
  name: string;
  description: string;
  seatLimit: number | null;
  monthlyCredits: number;
  allowsCustomDomain: boolean;
  allowsSubUsers: boolean;
  sortOrder: number;
  isActive: boolean;
  features: unknown;
}): SharedPlan {
  return {
    id: plan.id,
    code: plan.code,
    tier: plan.tier,
    name: plan.name,
    description: plan.description,
    seatLimit: plan.seatLimit,
    monthlyCredits: plan.monthlyCredits,
    allowsCustomDomain: plan.allowsCustomDomain,
    allowsSubUsers: plan.allowsSubUsers,
    sortOrder: plan.sortOrder,
    isActive: plan.isActive,
    features: (plan.features as SharedPlan["features"]) ?? null,
  };
}

export async function listPlans() {
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
  return plans.map(toSharedPlan);
}

export async function getPlanByCode(code: PlanCode) {
  const plan = await prisma.plan.findUnique({ where: { code } });
  if (!plan || !plan.isActive) {
    throw notFound("Plan not found");
  }
  return plan;
}

export async function updatePlanMonthlyCredits(
  code: PlanCode,
  monthlyCredits: number,
) {
  const existing = await prisma.plan.findUnique({ where: { code } });
  if (!existing || !existing.isActive) {
    throw notFound("Plan not found");
  }
  const plan = await prisma.plan.update({
    where: { code },
    data: { monthlyCredits },
  });
  return toSharedPlan(plan);
}
