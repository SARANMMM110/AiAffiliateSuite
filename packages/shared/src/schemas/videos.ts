import { z } from "zod";

export const VideoTypeSchema = z.enum([
  "SALES",
  "PRODUCT_PROMOTION",
  "EXPLAINER",
]);
export type VideoType = z.infer<typeof VideoTypeSchema>;

export const ScriptStyleSchema = z.enum([
  "EASY",
  "PROFESSIONAL",
  "CONVERSATIONAL",
  "PERSUASIVE",
]);
export type ScriptStyle = z.infer<typeof ScriptStyleSchema>;

export const VideoAspectRatioSchema = z.enum(["LANDSCAPE_16_9"]);
export type VideoAspectRatio = z.infer<typeof VideoAspectRatioSchema>;

export const VideoProjectStatusSchema = z.enum([
  "DRAFT",
  "ANALYZING",
  "SCRIPT_READY",
  "SCENES_READY",
  "GENERATING_ASSETS",
  "READY_TO_RENDER",
  "RENDERING",
  "COMPLETED",
  "FAILED",
]);
export type VideoProjectStatus = z.infer<typeof VideoProjectStatusSchema>;

export const VideoJobTypeSchema = z.enum([
  "PRODUCT_ANALYSIS",
  "SCRIPT_GENERATION",
  "SCENE_IMAGE",
  "SCENE_AUDIO",
  "BATCH_SCENE_ASSETS",
  "VIDEO_RENDER",
  "VOICE_TRAINING",
  "VOICE_PREVIEW",
]);
export type VideoJobType = z.infer<typeof VideoJobTypeSchema>;

export const JobStatusSchema = z.enum([
  "QUEUED",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const CreateVideoProjectSchema = z
  .object({
    title: z.string().trim().min(2).max(160).default("Untitled video"),
    /** Required unless `blank` is true. */
    productUrl: z.string().trim().max(2048).optional(),
    videoType: VideoTypeSchema.default("PRODUCT_PROMOTION"),
    scriptStyle: ScriptStyleSchema.default("CONVERSATIONAL"),
    aspectRatio: VideoAspectRatioSchema.default("LANDSCAPE_16_9"),
    sceneCount: z.number().int().min(3).max(12).default(5),
    /** READY personal custom voice — required for all video projects. */
    voiceProfileId: z.string().uuid(),
    /** Create 5 empty scenes without AI script / product URL analysis. */
    blank: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if (value.blank) return;
    const url = value.productUrl?.trim() ?? "";
    if (!url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Product URL is required",
        path: ["productUrl"],
      });
      return;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("protocol");
      }
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Product URL must be a valid http(s) URL",
        path: ["productUrl"],
      });
    }
  });
export type CreateVideoProjectInput = z.infer<typeof CreateVideoProjectSchema>;

export const UpdateVideoProjectSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  videoType: VideoTypeSchema.optional(),
  scriptStyle: ScriptStyleSchema.optional(),
  voiceProfileId: z.string().uuid().nullable().optional(),
  script: z.string().max(50_000).optional(),
  productSummary: z.string().max(20_000).optional(),
  productName: z.string().max(200).optional().nullable(),
});
export type UpdateVideoProjectInput = z.infer<typeof UpdateVideoProjectSchema>;

export const UpdateVideoSceneSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  narrationText: z.string().max(5000).optional(),
  imagePrompt: z.string().max(2000).optional(),
  order: z.number().int().min(0).max(99).optional(),
});
export type UpdateVideoSceneInput = z.infer<typeof UpdateVideoSceneSchema>;

export const ReorderScenesSchema = z.object({
  sceneIds: z.array(z.string().uuid()).min(1).max(24),
});
export type ReorderScenesInput = z.infer<typeof ReorderScenesSchema>;

export const VideoProjectSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  productName: z.string().nullable(),
  videoType: VideoTypeSchema,
  status: VideoProjectStatusSchema,
  sceneCount: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  hasRender: z.boolean(),
});
export type VideoProjectSummary = z.infer<typeof VideoProjectSummarySchema>;
