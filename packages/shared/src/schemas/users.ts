import { z } from "zod";

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

/** BYOK OpenAI key for text + image. Empty string clears the stored key. */
export const UpdateAiKeysSchema = z.object({
  openaiApiKey: z
    .string()
    .max(256)
    .optional()
    .refine(
      (v) => v === undefined || v === "" || /^sk-[A-Za-z0-9_\-]+$/.test(v.trim()),
      "OpenAI API key must look like sk-…",
    ),
});
export type UpdateAiKeysInput = z.infer<typeof UpdateAiKeysSchema>;

export const AiKeysStatusSchema = z.object({
  openaiApiKeySet: z.boolean(),
  openaiApiKeyPreview: z.string().nullable(),
});
export type AiKeysStatus = z.infer<typeof AiKeysStatusSchema>;
