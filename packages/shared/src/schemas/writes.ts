import { z } from "zod";

export const WriteKindSchema = z.enum([
  "EMAIL",
  "DESCRIPTION",
  "POST",
  "HEADLINES",
  "AD_COPY",
  "REVIEW",
]);
export type WriteKind = z.infer<typeof WriteKindSchema>;

export const WriteEmailSchema = z.object({
  kind: z.literal("EMAIL"),
  topic: z.string().trim().min(3).max(500),
  audience: z.string().trim().max(300).optional(),
  tone: z.string().trim().max(80).optional(),
  productUrl: z.string().trim().url().max(2048).optional(),
  affiliateLink: z.string().trim().url().max(2048).optional(),
});

export const WriteDescriptionSchema = z.object({
  kind: z.literal("DESCRIPTION"),
  productName: z.string().trim().min(1).max(200),
  features: z.string().trim().max(4000).optional(),
  audience: z.string().trim().max(300).optional(),
  affiliateLink: z.string().trim().url().max(2048).optional(),
});

export const WritePostSchema = z.object({
  kind: z.literal("POST"),
  topic: z.string().trim().min(3).max(500),
  platform: z
    .enum(["generic", "x", "linkedin", "facebook", "instagram"])
    .default("generic"),
  affiliateLink: z.string().trim().url().max(2048).optional(),
});

export const WriteHeadlinesSchema = z.object({
  kind: z.literal("HEADLINES"),
  topic: z.string().trim().min(3).max(500),
  audience: z.string().trim().max(300).optional(),
  affiliateLink: z.string().trim().url().max(2048).optional(),
});

export const WriteAdCopySchema = z.object({
  kind: z.literal("AD_COPY"),
  topic: z.string().trim().min(3).max(500),
  platform: z
    .enum(["generic", "facebook", "google", "native", "youtube"])
    .default("generic"),
  audience: z.string().trim().max(300).optional(),
  affiliateLink: z.string().trim().url().max(2048).optional(),
});

export const WriteReviewSchema = z.object({
  kind: z.literal("REVIEW"),
  productName: z.string().trim().min(1).max(200),
  features: z.string().trim().max(4000).optional(),
  audience: z.string().trim().max(300).optional(),
  affiliateLink: z.string().trim().url().max(2048).optional(),
});

export const WriteRequestSchema = z.discriminatedUnion("kind", [
  WriteEmailSchema,
  WriteDescriptionSchema,
  WritePostSchema,
  WriteHeadlinesSchema,
  WriteAdCopySchema,
  WriteReviewSchema,
]);
export type WriteRequestInput = z.infer<typeof WriteRequestSchema>;

export const WriteResultSchema = z.object({
  id: z.string().uuid(),
  kind: WriteKindSchema,
  title: z.string(),
  content: z.string(),
  creditCost: z.number().int().nonnegative(),
  creditTransactionId: z.string().uuid(),
  providerKey: z.string(),
  createdAt: z.string().datetime(),
});
export type WriteResult = z.infer<typeof WriteResultSchema>;
