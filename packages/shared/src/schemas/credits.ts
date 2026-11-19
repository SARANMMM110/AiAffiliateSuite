import { z } from "zod";
import {
  CreditPurchaseEnquiryStatusSchema,
  CreditTransactionTypeSchema,
} from "../enums.js";

/** Pricing: $10 USD per 100 credits (offline / email payment). */
export const CREDIT_PACK_CREDITS = 100;
export const CREDIT_PACK_PRICE_USD_CENTS = 1000;

export function quoteCreditPurchaseUsdCents(credits: number): number {
  return Math.round((credits / CREDIT_PACK_CREDITS) * CREDIT_PACK_PRICE_USD_CENTS);
}

export const CreditBalanceSchema = z.object({
  balance: z.number().int().nonnegative(),
  accountId: z.string().uuid(),
  updatedAt: z.string().datetime(),
});
export type CreditBalance = z.infer<typeof CreditBalanceSchema>;

export const CreditTransactionSchema = z.object({
  id: z.string().uuid(),
  type: CreditTransactionTypeSchema,
  amount: z.number().int(),
  previousBalance: z.number().int(),
  resultingBalance: z.number().int(),
  description: z.string(),
  referenceId: z.string().nullable(),
  createdAt: z.string().datetime(),
});
export type CreditTransactionDto = z.infer<typeof CreditTransactionSchema>;

/** Minimum credits per enquiry (priced at CREDIT_PACK_PRICE per CREDIT_PACK_CREDITS). */
export const CREDIT_PURCHASE_MIN_CREDITS = 1;

export const CreateCreditPurchaseEnquirySchema = z.object({
  creditsRequested: z
    .number()
    .int()
    .min(CREDIT_PURCHASE_MIN_CREDITS)
    .max(100_000),
  note: z.string().trim().max(1000).optional(),
});
export type CreateCreditPurchaseEnquiryInput = z.infer<
  typeof CreateCreditPurchaseEnquirySchema
>;

export const CreditPurchaseEnquirySchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  userEmail: z.string().email().optional(),
  userFullName: z.string().nullable().optional(),
  creditsRequested: z.number().int(),
  quotedUsdCents: z.number().int(),
  status: CreditPurchaseEnquiryStatusSchema,
  note: z.string().nullable(),
  adminNote: z.string().nullable().optional(),
  fulfilledAt: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime().optional(),
});
export type CreditPurchaseEnquiry = z.infer<typeof CreditPurchaseEnquirySchema>;

export const UpdateCreditPurchaseEnquirySchema = z.object({
  status: CreditPurchaseEnquiryStatusSchema.optional(),
  adminNote: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateCreditPurchaseEnquiryInput = z.infer<
  typeof UpdateCreditPurchaseEnquirySchema
>;
