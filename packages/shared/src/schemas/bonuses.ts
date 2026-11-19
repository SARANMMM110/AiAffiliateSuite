import { z } from "zod";
import {
  BonusDeliveryTypeSchema,
  BonusStatusSchema,
  BonusTypeSchema,
} from "../enums.js";

export const BonusResourceInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  resourceType: z.string().trim().max(80).optional().nullable(),
  fileUrl: z.string().trim().max(2048).optional().nullable(),
  fileAssetId: z.string().uuid().optional().nullable(),
  externalUrl: z
    .string()
    .trim()
    .url()
    .max(2048)
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});
export type BonusResourceInput = z.infer<typeof BonusResourceInputSchema>;

export const CreateBonusSchema = z.object({
  name: z.string().trim().min(1).max(160).default("Untitled Bonus"),
  shortDescription: z.string().trim().max(500).optional().nullable(),
  detailedDescription: z.string().trim().max(20000).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  coverImageUrl: z.string().trim().max(2048).optional().nullable(),
  coverAssetId: z.string().uuid().optional().nullable(),
  bonusValue: z.number().min(0).max(1_000_000).optional().nullable(),
  originalValue: z.number().min(0).max(1_000_000).optional().nullable(),
  bonusType: BonusTypeSchema.optional(),
  deliveryType: BonusDeliveryTypeSchema.optional(),
  benefits: z.array(z.string().trim().min(1).max(300)).max(50).optional(),
  targetAudience: z.string().trim().max(500).optional().nullable(),
  instructions: z.string().trim().max(10000).optional().nullable(),
  callToAction: z.string().trim().max(300).optional().nullable(),
  externalUrl: z
    .string()
    .trim()
    .url()
    .max(2048)
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  resources: z.array(BonusResourceInputSchema).max(50).optional(),
});
export type CreateBonusInput = z.infer<typeof CreateBonusSchema>;

export const UpdateBonusSchema = CreateBonusSchema.partial().extend({
  status: BonusStatusSchema.optional(),
  resources: z.array(BonusResourceInputSchema).max(50).optional(),
});
export type UpdateBonusInput = z.infer<typeof UpdateBonusSchema>;

export const BonusListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: BonusStatusSchema.optional(),
  bonusType: BonusTypeSchema.optional(),
  sort: z
    .enum(["updatedAt", "createdAt", "name", "bonusValue"])
    .default("updatedAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  campaignId: z.string().uuid().optional(),
});
export type BonusListQuery = z.infer<typeof BonusListQuerySchema>;

export const CreateBonusBundleSchema = z.object({
  name: z.string().trim().min(1).max(160).default("Untitled Bundle"),
  description: z.string().trim().max(5000).optional().nullable(),
  displayedValue: z.number().min(0).max(1_000_000).optional().nullable(),
  bonusIds: z.array(z.string().uuid()).max(50).optional(),
});
export type CreateBonusBundleInput = z.infer<typeof CreateBonusBundleSchema>;

export const UpdateBonusBundleSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  displayedValue: z.number().min(0).max(1_000_000).optional().nullable(),
  status: BonusStatusSchema.optional(),
  bonusIds: z.array(z.string().uuid()).max(50).optional(),
});
export type UpdateBonusBundleInput = z.infer<typeof UpdateBonusBundleSchema>;

export const AttachBonusCampaignsSchema = z.object({
  campaignIds: z.array(z.string().uuid()).max(50),
});
export type AttachBonusCampaignsInput = z.infer<
  typeof AttachBonusCampaignsSchema
>;

/** Generate / refresh a bonus cover image from text and optional reference art. */
export const GenerateBonusCoverSchema = z.object({
  prompt: z.string().trim().max(2000).optional(),
  headline: z.string().trim().max(120).optional(),
  text: z.string().trim().max(500).optional(),
  /** Existing uploaded asset to style-match (optional). */
  referenceAssetId: z.string().uuid().optional(),
});
export type GenerateBonusCoverInput = z.infer<typeof GenerateBonusCoverSchema>;
