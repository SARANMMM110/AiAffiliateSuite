import { z } from "zod";
import {
  AgencyMembershipStatusSchema,
  PlanCodeSchema,
  PlanTierSchema,
  RegistrationInviteStatusSchema,
  TIER1_PLAN_CODES,
  WhitelabelDomainStatusSchema,
} from "../enums.js";

export const PlanFeaturesSchema = z.object({
  maxCampaigns: z.number().int().nullable(),
  maxVideos: z.number().int().nullable(),
  maxPages: z.number().int().nullable(),
  voiceTraining: z.boolean(),
  emailAutomation: z.boolean(),
  thumbnails: z.boolean(),
  bonuses: z.boolean(),
});
export type PlanFeatures = z.infer<typeof PlanFeaturesSchema>;

export const PlanSchema = z.object({
  id: z.string().uuid(),
  code: PlanCodeSchema,
  tier: PlanTierSchema,
  name: z.string(),
  description: z.string(),
  seatLimit: z.number().int().nullable(),
  monthlyCredits: z.number().int(),
  allowsCustomDomain: z.boolean(),
  allowsSubUsers: z.boolean(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  features: PlanFeaturesSchema.nullable(),
});
export type Plan = z.infer<typeof PlanSchema>;

/**
 * Admin: set one-time included credits granted by a plan on signup/invite.
 * Field name stays `monthlyCredits` for DB compatibility.
 */
export const UpdatePlanMonthlyCreditsSchema = z.object({
  monthlyCredits: z.number().int().min(0).max(10_000_000),
});
export type UpdatePlanMonthlyCreditsInput = z.infer<
  typeof UpdatePlanMonthlyCreditsSchema
>;

export const CreateRegistrationInviteSchema = z.object({
  planCode: PlanCodeSchema,
  label: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().max(320).optional(),
  maxUses: z.number().int().min(1).max(10_000).default(1),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});
export type CreateRegistrationInviteInput = z.infer<
  typeof CreateRegistrationInviteSchema
>;

export const RegistrationInviteSchema = z.object({
  id: z.string().uuid(),
  label: z.string().nullable(),
  planCode: PlanCodeSchema,
  planName: z.string(),
  email: z.string().nullable(),
  status: RegistrationInviteStatusSchema,
  maxUses: z.number().int(),
  useCount: z.number().int(),
  expiresAt: z.string().datetime().nullable(),
  inviteUrl: z.string().url().optional(),
  token: z.string().optional(),
  createdAt: z.string().datetime(),
});
export type RegistrationInvite = z.infer<typeof RegistrationInviteSchema>;

export const AgencyCreateSubUserSchema = z.object({
  email: z.string().trim().email().max(320),
  fullName: z.string().trim().min(1).max(120),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Za-z]/)
    .regex(/[0-9]/),
  planCode: z.enum(TIER1_PLAN_CODES),
});
export type AgencyCreateSubUserInput = z.infer<typeof AgencyCreateSubUserSchema>;

export const AgencyInviteSubUserSchema = z.object({
  email: z.string().trim().email().max(320),
  fullName: z.string().trim().min(1).max(120).optional(),
  planCode: z.enum(TIER1_PLAN_CODES),
  /** `link` returns a copyable registration URL; `email` also sends that URL to the invitee. */
  deliveryMethod: z.enum(["link", "email"]).default("link"),
});
export type AgencyInviteSubUserInput = z.infer<typeof AgencyInviteSubUserSchema>;

export const AgencyChangeSubUserPlanSchema = z.object({
  planCode: z.enum(TIER1_PLAN_CODES),
});
export type AgencyChangeSubUserPlanInput = z.infer<
  typeof AgencyChangeSubUserPlanSchema
>;

export const AgencyMembershipSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().nullable(),
  status: AgencyMembershipStatusSchema,
  assignedPlanCode: PlanCodeSchema,
  memberUserId: z.string().uuid().nullable(),
  inviteUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  acceptedAt: z.string().datetime().nullable(),
});
export type AgencyMembership = z.infer<typeof AgencyMembershipSchema>;

const HexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #2F6BFF");

/** Nav path → custom label overrides for the workspace shell. */
export const WhitelabelMenuLabelsSchema = z
  .record(z.string().trim().min(1).max(40))
  .default({});
export type WhitelabelMenuLabels = z.infer<typeof WhitelabelMenuLabelsSchema>;

export const WHITELABEL_MENU_KEYS = [
  "/app",
  "/app/pages",
  "/app/voice",
  "/app/videos",
  "/app/bonuses",
  "/app/thumbnails",
  "/app/email",
  "/app/write",
  "/app/knowledge",
  "/app/agency",
  "/app/credits",
  "/app/account",
] as const;

export const ConnectWhitelabelDomainSchema = z.object({
  hostname: z
    .string()
    .trim()
    .min(3)
    .max(253)
    .regex(/^[a-z0-9.-]+$/i, "Invalid hostname"),
  brandName: z.string().trim().min(1).max(120).optional(),
  primaryColor: HexColorSchema.optional(),
});
export type ConnectWhitelabelDomainInput = z.infer<
  typeof ConnectWhitelabelDomainSchema
>;

export const UpdateWhitelabelBrandSchema = z.object({
  brandName: z.string().trim().min(1).max(120).nullable().optional(),
  companyName: z.string().trim().min(1).max(120).nullable().optional(),
  tagline: z.string().trim().min(1).max(240).nullable().optional(),
  logoUrl: z.union([z.string().trim().url().max(2048), z.null()]).optional(),
  iconUrl: z.union([z.string().trim().url().max(2048), z.null()]).optional(),
  primaryColor: z.union([HexColorSchema, z.null()]).optional(),
  secondaryColor: z.union([HexColorSchema, z.null()]).optional(),
  loginHeadline: z.union([z.string().trim().min(1).max(200), z.null()]).optional(),
  loginBody: z.union([z.string().trim().min(1).max(2000), z.null()]).optional(),
  salesHeadline: z.union([z.string().trim().min(1).max(200), z.null()]).optional(),
  salesBody: z.union([z.string().trim().min(1).max(2000), z.null()]).optional(),
  menuLabels: WhitelabelMenuLabelsSchema.optional(),
  supportEmail: z
    .union([z.string().trim().email().max(320), z.null()])
    .optional(),
  websiteUrl: z.union([z.string().trim().url().max(500), z.null()]).optional(),
});
export type UpdateWhitelabelBrandInput = z.infer<
  typeof UpdateWhitelabelBrandSchema
>;

export const WhitelabelDnsRecordSchema = z.object({
  type: z.enum(["CNAME", "A", "TXT"]),
  host: z.string(),
  value: z.string(),
  note: z.string().optional(),
});
export type WhitelabelDnsRecord = z.infer<typeof WhitelabelDnsRecordSchema>;

export const WhitelabelDomainSchema = z.object({
  id: z.string().uuid(),
  hostname: z.string(),
  status: WhitelabelDomainStatusSchema,
  brandName: z.string().nullable(),
  companyName: z.string().nullable(),
  tagline: z.string().nullable(),
  logoUrl: z.string().nullable(),
  iconUrl: z.string().nullable(),
  primaryColor: z.string().nullable(),
  secondaryColor: z.string().nullable(),
  loginHeadline: z.string().nullable(),
  loginBody: z.string().nullable(),
  salesHeadline: z.string().nullable(),
  salesBody: z.string().nullable(),
  menuLabels: WhitelabelMenuLabelsSchema,
  supportEmail: z.string().nullable(),
  websiteUrl: z.string().nullable(),
  verifyToken: z.string().nullable(),
  dnsNotes: z.string().nullable(),
  lastVerifyError: z.string().nullable(),
  verifiedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type WhitelabelDomain = z.infer<typeof WhitelabelDomainSchema>;

/** Public brand payload served on an ACTIVE custom domain. */
export const WhitelabelPublicBrandSchema = z.object({
  hostname: z.string(),
  brandName: z.string(),
  tagline: z.string().nullable(),
  logoUrl: z.string().nullable(),
  iconUrl: z.string().nullable(),
  primaryColor: z.string().nullable(),
  secondaryColor: z.string().nullable(),
  loginHeadline: z.string().nullable(),
  loginBody: z.string().nullable(),
  salesHeadline: z.string().nullable(),
  salesBody: z.string().nullable(),
  menuLabels: WhitelabelMenuLabelsSchema,
  supportEmail: z.string().nullable(),
});
export type WhitelabelPublicBrand = z.infer<typeof WhitelabelPublicBrandSchema>;
