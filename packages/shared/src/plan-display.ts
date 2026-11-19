import type { PlanCode, PlanTier } from "./enums.js";

export const PLAN_TIER_LABELS: Record<PlanTier, string> = {
  TIER1: "Tier 1 · Individual",
  TIER2: "Tier 2 · Agency",
  TIER3: "Tier 3 · Whitelabel",
};

export const PLAN_CODE_LABELS: Record<PlanCode, string> = {
  PERSONAL: "Personal",
  PRO: "Pro",
  UNLIMITED: "Unlimited",
  AGENCY_50: "Agency 50",
  AGENCY_100: "Agency 100",
  AGENCY_250: "Agency 250",
  WHITELABEL: "Whitelabel",
};

export const PLAN_CODE_TIERS: Record<PlanCode, PlanTier> = {
  PERSONAL: "TIER1",
  PRO: "TIER1",
  UNLIMITED: "TIER1",
  AGENCY_50: "TIER2",
  AGENCY_100: "TIER2",
  AGENCY_250: "TIER2",
  WHITELABEL: "TIER3",
};

export function planNameForCode(code: PlanCode | null | undefined): string | null {
  if (!code) return null;
  return PLAN_CODE_LABELS[code] ?? code;
}

export function planTierForCode(
  code: PlanCode | null | undefined,
): PlanTier | null {
  if (!code) return null;
  return PLAN_CODE_TIERS[code] ?? null;
}

export function planTierLabel(tier: PlanTier | null | undefined): string | null {
  if (!tier) return null;
  return PLAN_TIER_LABELS[tier] ?? tier;
}
