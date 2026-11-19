import { z } from "zod";
import { ThumbnailStatusSchema } from "../enums.js";

export const ThumbnailPresetSchema = z.enum([
  "youtube",
  "youtube_shorts",
  "instagram_post",
  "instagram_portrait",
  "instagram_story",
  "facebook_landscape",
  "custom",
]);
export type ThumbnailPreset = z.infer<typeof ThumbnailPresetSchema>;

export const THUMBNAIL_PRESETS: Record<
  Exclude<ThumbnailPreset, "custom">,
  { width: number; height: number; label: string }
> = {
  youtube: { width: 1280, height: 720, label: "YouTube thumbnail" },
  youtube_shorts: { width: 1080, height: 1920, label: "YouTube Shorts cover" },
  instagram_post: { width: 1080, height: 1080, label: "Instagram post" },
  instagram_portrait: {
    width: 1080,
    height: 1350,
    label: "Instagram portrait",
  },
  instagram_story: {
    width: 1080,
    height: 1920,
    label: "Instagram Story/Reel cover",
  },
  facebook_landscape: {
    width: 1200,
    height: 630,
    label: "Facebook landscape",
  },
};

export const MAX_THUMBNAIL_DIMENSION = 4096;
export const MAX_THUMBNAIL_PIXELS = 1280 * 1920 * 2;

export const ThumbnailTextAlignSchema = z.enum(["left", "center", "right"]);
export const ThumbnailElementTypeSchema = z.enum([
  "background",
  "rect",
  "ellipse",
  "text",
  "image",
]);

export const ThumbnailElementSchema = z.object({
  id: z.string().min(1).max(64),
  type: ThumbnailElementTypeSchema,
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.number().default(0),
  opacity: z.number().min(0).max(1).default(1),
  zIndex: z.number().int().default(0),
  fill: z.string().max(64).optional(),
  stroke: z.string().max(64).optional(),
  strokeWidth: z.number().min(0).max(64).optional(),
  text: z.string().max(2000).optional(),
  fontFamily: z.string().max(120).optional(),
  fontSize: z.number().min(8).max(400).optional(),
  fontWeight: z.union([z.string(), z.number()]).optional(),
  color: z.string().max(64).optional(),
  align: ThumbnailTextAlignSchema.optional(),
  src: z.string().max(4096).optional(),
  locked: z.boolean().optional(),
});
export type ThumbnailElement = z.infer<typeof ThumbnailElementSchema>;

export const ThumbnailDesignSchema = z.object({
  version: z.literal(1).default(1),
  width: z.number().int().min(64).max(MAX_THUMBNAIL_DIMENSION),
  height: z.number().int().min(64).max(MAX_THUMBNAIL_DIMENSION),
  background: z.string().max(64).default("#0f172a"),
  elements: z.array(ThumbnailElementSchema).max(200),
});
export type ThumbnailDesign = z.infer<typeof ThumbnailDesignSchema>;

export const CreateThumbnailSchema = z
  .object({
    name: z.string().trim().min(1).max(160).default("Untitled Thumbnail"),
    preset: ThumbnailPresetSchema.optional().default("youtube"),
    width: z
      .number()
      .int()
      .min(64)
      .max(MAX_THUMBNAIL_DIMENSION)
      .optional(),
    height: z
      .number()
      .int()
      .min(64)
      .max(MAX_THUMBNAIL_DIMENSION)
      .optional(),
    templateKey: z.string().trim().max(80).optional().nullable(),
    design: ThumbnailDesignSchema.optional(),
  })
  .superRefine((val, ctx) => {
    const w = val.width ?? THUMBNAIL_PRESETS.youtube.width;
    const h = val.height ?? THUMBNAIL_PRESETS.youtube.height;
    if (w * h > MAX_THUMBNAIL_PIXELS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Thumbnail dimensions exceed safe pixel budget",
      });
    }
  });
export type CreateThumbnailInput = z.infer<typeof CreateThumbnailSchema>;

export const UpdateThumbnailSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  status: ThumbnailStatusSchema.optional(),
  preset: ThumbnailPresetSchema.optional(),
  width: z.number().int().min(64).max(MAX_THUMBNAIL_DIMENSION).optional(),
  height: z.number().int().min(64).max(MAX_THUMBNAIL_DIMENSION).optional(),
  design: ThumbnailDesignSchema.optional(),
  previewUrl: z.string().max(4096).optional().nullable(),
});
export type UpdateThumbnailInput = z.infer<typeof UpdateThumbnailSchema>;

export const ThumbnailListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: ThumbnailStatusSchema.optional(),
  sort: z.enum(["updatedAt", "createdAt", "name"]).default("updatedAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  campaignId: z.string().uuid().optional(),
});
export type ThumbnailListQuery = z.infer<typeof ThumbnailListQuerySchema>;

export const ThumbnailAiGenerateSchema = z.object({
  mode: z
    .enum(["background", "concept", "headlines", "variations"])
    .default("background"),
  /** Optional art direction; headline/text/reference can stand alone. */
  prompt: z.string().trim().max(2000).optional(),
  headline: z.string().trim().max(120).optional(),
  text: z.string().trim().max(500).optional(),
  /** Existing uploaded asset to style-match (optional). */
  referenceAssetId: z.string().uuid().optional(),
  count: z.number().int().min(1).max(5).optional().default(3),
});
export type ThumbnailAiGenerateInput = z.infer<typeof ThumbnailAiGenerateSchema>;

export const ThumbnailExportMetaSchema = z.object({
  format: z.enum(["png", "jpeg"]),
  width: z.number().int().min(64).max(MAX_THUMBNAIL_DIMENSION),
  height: z.number().int().min(64).max(MAX_THUMBNAIL_DIMENSION),
});
export type ThumbnailExportMeta = z.infer<typeof ThumbnailExportMetaSchema>;
