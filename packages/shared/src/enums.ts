import { z } from "zod";

export const RoleSchema = z.enum(["USER", "ADMIN"]);
export type Role = z.infer<typeof RoleSchema>;

export const PlanTierSchema = z.enum(["TIER1", "TIER2", "TIER3"]);
export type PlanTier = z.infer<typeof PlanTierSchema>;

export const PlanCodeSchema = z.enum([
  "PERSONAL",
  "PRO",
  "UNLIMITED",
  "AGENCY_50",
  "AGENCY_100",
  "AGENCY_250",
  "WHITELABEL",
]);
export type PlanCode = z.infer<typeof PlanCodeSchema>;

export const RegistrationInviteStatusSchema = z.enum([
  "ACTIVE",
  "REVOKED",
  "EXHAUSTED",
  "EXPIRED",
]);
export type RegistrationInviteStatus = z.infer<
  typeof RegistrationInviteStatusSchema
>;

export const AgencyMembershipStatusSchema = z.enum([
  "INVITED",
  "ACTIVE",
  "DISABLED",
]);
export type AgencyMembershipStatus = z.infer<
  typeof AgencyMembershipStatusSchema
>;

export const WhitelabelDomainStatusSchema = z.enum([
  "PENDING",
  "DNS",
  "VERIFY",
  "FAILED",
  "ACTIVE",
  "DISABLED",
]);
export type WhitelabelDomainStatus = z.infer<
  typeof WhitelabelDomainStatusSchema
>;

/** Domain statuses that publish branding on the custom host. */
export const LIVE_WHITELABEL_STATUSES = ["ACTIVE"] as const;

/** Tier-1 plans that agency owners may assign to sub-users. */
export const TIER1_PLAN_CODES = ["PERSONAL", "PRO", "UNLIMITED"] as const;
export type Tier1PlanCode = (typeof TIER1_PLAN_CODES)[number];

export const CreditTransactionTypeSchema = z.enum([
  "INITIAL_ALLOCATION",
  "PURCHASE",
  "AI_GENERATION",
  "REFUND",
  "ADMIN_ADJUSTMENT",
]);
export type CreditTransactionType = z.infer<typeof CreditTransactionTypeSchema>;

export const CreditPurchaseEnquiryStatusSchema = z.enum([
  "PENDING",
  "CONTACTED",
  "FULFILLED",
  "CANCELLED",
]);
export type CreditPurchaseEnquiryStatus = z.infer<
  typeof CreditPurchaseEnquiryStatusSchema
>;

export const ProjectStatusSchema = z.enum(["ACTIVE", "ARCHIVED"]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const CampaignStatusSchema = z.enum([
  "DRAFT",
  "ACTIVE",
  "PAUSED",
  "COMPLETED",
  "ARCHIVED",
]);
export type CampaignStatus = z.infer<typeof CampaignStatusSchema>;

export const BonusStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type BonusStatus = z.infer<typeof BonusStatusSchema>;

export const BonusTypeSchema = z.enum([
  "EBOOK",
  "CHECKLIST",
  "TEMPLATE",
  "GUIDE",
  "VIDEO",
  "AUDIO",
  "COURSE",
  "RESOURCE_COLLECTION",
  "OTHER",
]);
export type BonusType = z.infer<typeof BonusTypeSchema>;

export const BonusDeliveryTypeSchema = z.enum([
  "DOWNLOAD",
  "INTERNAL_PAGE",
  "EXTERNAL_URL",
  "COLLECTION",
]);
export type BonusDeliveryType = z.infer<typeof BonusDeliveryTypeSchema>;

export const ThumbnailStatusSchema = z.enum(["DRAFT", "COMPLETED", "ARCHIVED"]);
export type ThumbnailStatus = z.infer<typeof ThumbnailStatusSchema>;

export const CampaignAssetKindSchema = z.enum([
  "LANDING_PAGE",
  "EMAIL_TEMPLATE",
  "EMAIL_CAMPAIGN",
  "VIDEO_PROJECT",
  "THUMBNAIL",
  "BONUS",
  "BONUS_BUNDLE",
  "WRITE",
  "MEDIA",
]);
export type CampaignAssetKind = z.infer<typeof CampaignAssetKindSchema>;

export const CampaignEventTypeSchema = z.enum([
  "VISIT",
  "LANDING_VIEW",
  "CLICK",
  "LEAD",
  "CONVERSION",
  "EMAIL_OPEN",
  "EMAIL_CLICK",
  "OTHER",
]);
export type CampaignEventType = z.infer<typeof CampaignEventTypeSchema>;

export const AICapabilitySchema = z.enum([
  "TEXT",
  "IMAGE",
  "SPEECH",
  "VOICE_TRAINING",
  "VIDEO",
]);
export type AICapability = z.infer<typeof AICapabilitySchema>;

export const AssetKindSchema = z.enum([
  "IMAGE",
  "AUDIO",
  "VIDEO",
  "DOCUMENT",
  "OTHER",
]);
export type AssetKind = z.infer<typeof AssetKindSchema>;

export const AssetStatusSchema = z.enum([
  "PENDING",
  "READY",
  "FAILED",
  "DELETED",
]);
export type AssetStatus = z.infer<typeof AssetStatusSchema>;
