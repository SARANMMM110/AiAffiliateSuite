import { z } from "zod";
import { PlanCodeSchema, PlanTierSchema, RoleSchema } from "../enums.js";

export const RegisterSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include a letter")
    .regex(/[0-9]/, "Password must include a number"),
  fullName: z.string().trim().min(1).max(120).optional(),
  inviteToken: z.string().trim().min(20).max(512),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().email().max(320),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(20).max(512),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Za-z]/)
    .regex(/[0-9]/),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const PublicUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().nullable(),
  role: RoleSchema,
  isActive: z.boolean(),
  planCode: PlanCodeSchema.nullable().optional(),
  planName: z.string().nullable().optional(),
  planTier: PlanTierSchema.nullable().optional(),
  agencyOwnerId: z.string().uuid().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type PublicUser = z.infer<typeof PublicUserSchema>;
