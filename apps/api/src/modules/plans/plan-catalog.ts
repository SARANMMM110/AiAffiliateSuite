import type { PlanCode, PlanFeatures, PlanTier } from "@aas/shared";

export type PlanSeed = {
  code: PlanCode;
  tier: PlanTier;
  name: string;
  description: string;
  seatLimit: number | null;
  monthlyCredits: number;
  allowsCustomDomain: boolean;
  allowsSubUsers: boolean;
  sortOrder: number;
  features: PlanFeatures;
};

export const PLAN_CATALOG: PlanSeed[] = [
  {
    code: "PERSONAL",
    tier: "TIER1",
    name: "Personal",
    description: "Solo creators — core studios with starter limits.",
    seatLimit: null,
    monthlyCredits: 100,
    allowsCustomDomain: false,
    allowsSubUsers: false,
    sortOrder: 10,
    features: {
      maxCampaigns: 5,
      maxVideos: 10,
      maxPages: 10,
      voiceTraining: false,
      emailAutomation: false,
      thumbnails: true,
      bonuses: true,
    },
  },
  {
    code: "PRO",
    tier: "TIER1",
    name: "Pro",
    description: "Growing affiliates — higher limits and voice training.",
    seatLimit: null,
    monthlyCredits: 500,
    allowsCustomDomain: false,
    allowsSubUsers: false,
    sortOrder: 20,
    features: {
      maxCampaigns: 25,
      maxVideos: 50,
      maxPages: 50,
      voiceTraining: true,
      emailAutomation: true,
      thumbnails: true,
      bonuses: true,
    },
  },
  {
    code: "UNLIMITED",
    tier: "TIER1",
    name: "Unlimited",
    description: "Full Tier 1 access with unrestricted studio usage.",
    seatLimit: null,
    monthlyCredits: 5_000,
    allowsCustomDomain: false,
    allowsSubUsers: false,
    sortOrder: 30,
    features: {
      maxCampaigns: null,
      maxVideos: null,
      maxPages: null,
      voiceTraining: true,
      emailAutomation: true,
      thumbnails: true,
      bonuses: true,
    },
  },
  {
    code: "AGENCY_50",
    tier: "TIER2",
    name: "Agency 50",
    description: "Invite up to 50 Tier-1 sub-users under your agency.",
    seatLimit: 50,
    monthlyCredits: 2_000,
    allowsCustomDomain: false,
    allowsSubUsers: true,
    sortOrder: 40,
    features: {
      maxCampaigns: null,
      maxVideos: null,
      maxPages: null,
      voiceTraining: true,
      emailAutomation: true,
      thumbnails: true,
      bonuses: true,
    },
  },
  {
    code: "AGENCY_100",
    tier: "TIER2",
    name: "Agency 100",
    description: "Scale to 100 Tier-1 seats with full studio access.",
    seatLimit: 100,
    monthlyCredits: 4_000,
    allowsCustomDomain: false,
    allowsSubUsers: true,
    sortOrder: 50,
    features: {
      maxCampaigns: null,
      maxVideos: null,
      maxPages: null,
      voiceTraining: true,
      emailAutomation: true,
      thumbnails: true,
      bonuses: true,
    },
  },
  {
    code: "AGENCY_250",
    tier: "TIER2",
    name: "Agency 250",
    description: "Enterprise agency capacity for 250 Tier-1 seats.",
    seatLimit: 250,
    monthlyCredits: 10_000,
    allowsCustomDomain: false,
    allowsSubUsers: true,
    sortOrder: 60,
    features: {
      maxCampaigns: null,
      maxVideos: null,
      maxPages: null,
      voiceTraining: true,
      emailAutomation: true,
      thumbnails: true,
      bonuses: true,
    },
  },
  {
    code: "WHITELABEL",
    tier: "TIER3",
    name: "Whitelabel",
    description: "Agency power plus custom domain branding.",
    seatLimit: 250,
    monthlyCredits: 15_000,
    allowsCustomDomain: true,
    allowsSubUsers: true,
    sortOrder: 70,
    features: {
      maxCampaigns: null,
      maxVideos: null,
      maxPages: null,
      voiceTraining: true,
      emailAutomation: true,
      thumbnails: true,
      bonuses: true,
    },
  },
];
