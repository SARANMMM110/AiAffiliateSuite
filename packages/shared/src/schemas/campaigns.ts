import { z } from "zod";
import {
  CampaignAssetKindSchema,
  CampaignEventTypeSchema,
  CampaignStatusSchema,
} from "../enums.js";

const optionalUrl = z
  .string()
  .trim()
  .url()
  .max(2048)
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null));

export const CreateCampaignSchema = z.object({
  name: z.string().trim().min(1).max(160).default("Untitled Campaign"),
  description: z.string().trim().max(5000).optional().nullable(),
  objective: z.string().trim().max(500).optional().nullable(),
  campaignType: z.string().trim().max(80).optional().nullable(),
  targetAudience: z.string().trim().max(1000).optional().nullable(),
  marketNiche: z.string().trim().max(200).optional().nullable(),
  status: CampaignStatusSchema.optional(),
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  productName: z.string().trim().max(200).optional().nullable(),
  productDescription: z.string().trim().max(5000).optional().nullable(),
  vendorName: z.string().trim().max(200).optional().nullable(),
  affiliateUrl: optionalUrl,
  trackingUrl: optionalUrl,
  productPrice: z.string().trim().max(80).optional().nullable(),
  commissionInfo: z.string().trim().max(500).optional().nullable(),
  offerDetails: z.string().trim().max(5000).optional().nullable(),
  promotionalNotes: z.string().trim().max(5000).optional().nullable(),
  coreAngle: z.string().trim().max(1000).optional().nullable(),
  mainBenefit: z.string().trim().max(1000).optional().nullable(),
  usp: z.string().trim().max(1000).optional().nullable(),
  primaryMessage: z.string().trim().max(2000).optional().nullable(),
  callToAction: z.string().trim().max(300).optional().nullable(),
  trafficSources: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  promotionalStrategy: z.string().trim().max(10000).optional().nullable(),
  notes: z.string().trim().max(10000).optional().nullable(),
  projectId: z.string().uuid().optional().nullable(),
});
export type CreateCampaignInput = z.infer<typeof CreateCampaignSchema>;

export const UpdateCampaignSchema = CreateCampaignSchema.partial();
export type UpdateCampaignInput = z.infer<typeof UpdateCampaignSchema>;

export const CampaignStatusTransitionSchema = z.object({
  status: CampaignStatusSchema,
});
export type CampaignStatusTransitionInput = z.infer<
  typeof CampaignStatusTransitionSchema
>;

export const CampaignListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: CampaignStatusSchema.optional(),
  sort: z.enum(["updatedAt", "createdAt", "name", "startDate"]).default("updatedAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});
export type CampaignListQuery = z.infer<typeof CampaignListQuerySchema>;

export const AttachCampaignAssetSchema = z.object({
  kind: CampaignAssetKindSchema,
  resourceId: z.string().uuid(),
  label: z.string().trim().max(200).optional().nullable(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});
export type AttachCampaignAssetInput = z.infer<typeof AttachCampaignAssetSchema>;

export const RecordCampaignEventSchema = z.object({
  eventType: CampaignEventTypeSchema,
  source: z.string().trim().max(120).optional().nullable(),
  value: z.number().min(0).max(1_000_000).optional().nullable(),
  metadata: z.record(z.unknown()).optional(),
  occurredAt: z.string().datetime().optional(),
});
export type RecordCampaignEventInput = z.infer<typeof RecordCampaignEventSchema>;

export const CampaignAnalyticsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
export type CampaignAnalyticsQuery = z.infer<typeof CampaignAnalyticsQuerySchema>;
