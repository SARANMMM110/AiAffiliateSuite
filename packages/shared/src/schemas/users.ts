import { z } from "zod";

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
