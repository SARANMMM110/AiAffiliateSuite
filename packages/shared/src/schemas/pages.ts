import { z } from "zod";
import { PageDocumentSchema } from "./page-document.js";

export const PageStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type PageStatus = z.infer<typeof PageStatusSchema>;

export const CreatePageSchema = z.object({
  title: z.string().trim().min(1).max(160).default("Untitled Page"),
  projectId: z.string().uuid().optional(),
  document: PageDocumentSchema.optional(),
});
export type CreatePageInput = z.infer<typeof CreatePageSchema>;

export const UpdatePageSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  status: PageStatusSchema.optional(),
  affiliateLink: z.string().trim().url().max(2048).nullable().optional(),
  sourceProductUrl: z.string().trim().url().max(2048).nullable().optional(),
  document: PageDocumentSchema.optional(),
  projectId: z.string().uuid().nullable().optional(),
});
export type UpdatePageInput = z.infer<typeof UpdatePageSchema>;

export const InstantPageSchema = z.object({
  productUrl: z.string().trim().url().max(2048),
  affiliateLink: z.string().trim().url().max(2048),
  title: z.string().trim().min(1).max(160).optional(),
});
export type InstantPageInput = z.infer<typeof InstantPageSchema>;

export const PageSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  publicId: z.string(),
  status: PageStatusSchema,
  affiliateLink: z.string().nullable(),
  sourceProductUrl: z.string().nullable(),
  publishedAt: z.string().datetime().nullable(),
  wordpressSiteId: z.string().uuid().nullable().optional(),
  wordpressPageId: z.string().nullable().optional(),
  wordpressUrl: z.string().nullable().optional(),
  wordpressSyncedAt: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type PageSummary = z.infer<typeof PageSummarySchema>;

export const PageDetailSchema = PageSummarySchema.extend({
  document: PageDocumentSchema,
  extractionNotes: z.string().nullable(),
  aiEnhanced: z.boolean(),
  projectId: z.string().uuid().nullable(),
});
export type PageDetail = z.infer<typeof PageDetailSchema>;
