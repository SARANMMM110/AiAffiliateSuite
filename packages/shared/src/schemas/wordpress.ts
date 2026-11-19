import { z } from "zod";

export const WordpressSiteStatusSchema = z.enum(["CONNECTED", "ERROR"]);
export type WordpressSiteStatus = z.infer<typeof WordpressSiteStatusSchema>;

export const ConnectWordpressSiteSchema = z.object({
  label: z.string().trim().min(1).max(120).optional(),
  siteUrl: z.string().trim().url().max(2048),
  username: z.string().trim().min(1).max(190),
  appPassword: z.string().trim().min(8).max(255),
});
export type ConnectWordpressSiteInput = z.infer<
  typeof ConnectWordpressSiteSchema
>;

export const UpdateWordpressSiteSchema = z.object({
  label: z.string().trim().min(1).max(120).optional(),
  siteUrl: z.string().trim().url().max(2048).optional(),
  username: z.string().trim().min(1).max(190).optional(),
  appPassword: z.string().trim().min(8).max(255).optional(),
});
export type UpdateWordpressSiteInput = z.infer<
  typeof UpdateWordpressSiteSchema
>;

export const WordpressSiteSummarySchema = z.object({
  id: z.string().uuid(),
  label: z.string(),
  siteUrl: z.string(),
  username: z.string(),
  status: WordpressSiteStatusSchema,
  lastError: z.string().nullable(),
  lastCheckedAt: z.string().datetime().nullable(),
  hasAppPassword: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type WordpressSiteSummary = z.infer<typeof WordpressSiteSummarySchema>;

export const PublishToWordpressSchema = z.object({
  siteId: z.string().uuid(),
  title: z.string().trim().min(1).max(160).optional(),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(190)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Slug must be URL-safe")
    .optional(),
  status: z.enum(["draft", "publish"]).default("publish"),
});
export type PublishToWordpressInput = z.infer<typeof PublishToWordpressSchema>;

export const WordpressDeployResultSchema = z.object({
  pageId: z.string().uuid(),
  wordpressPageId: z.string(),
  wordpressUrl: z.string(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  site: WordpressSiteSummarySchema.pick({
    id: true,
    label: true,
    siteUrl: true,
  }),
});
export type WordpressDeployResult = z.infer<typeof WordpressDeployResultSchema>;
