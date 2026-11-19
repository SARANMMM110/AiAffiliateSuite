import { z } from "zod";

export const DEFAULT_ACCESS_REQUEST_EMAIL = "5dollarfriday54@gmail.com";

export const ACCESS_REQUEST_EMAIL_KEY = "accessRequestEmail" as const;

export const AccessRequestEmailSchema = z.string().trim().email().max(320);

export const UpdateAccessRequestEmailSchema = z.object({
  email: AccessRequestEmailSchema,
});
export type UpdateAccessRequestEmailInput = z.infer<
  typeof UpdateAccessRequestEmailSchema
>;

export const AccessRequestEmailResponseSchema = z.object({
  email: AccessRequestEmailSchema,
});
export type AccessRequestEmailResponse = z.infer<
  typeof AccessRequestEmailResponseSchema
>;
