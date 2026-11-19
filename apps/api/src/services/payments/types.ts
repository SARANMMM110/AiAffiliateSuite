export type CreateCheckoutInput = {
  userId: string;
  creditPackId: string;
  successUrl: string;
  cancelUrl: string;
};

export type CreateCheckoutResult = {
  provider: string;
  checkoutId: string;
  url: string;
};

export type WebhookResult =
  | {
      type: "checkout.completed";
      paymentReference: string;
      userId: string;
      credits: number;
      amountCents: number;
    }
  | { type: "ignored" };

export interface PaymentProvider {
  readonly name: string;
  createCheckoutSession(
    input: CreateCheckoutInput,
  ): Promise<CreateCheckoutResult>;
  verifyAndParseWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined,
  ): Promise<WebhookResult>;
}
