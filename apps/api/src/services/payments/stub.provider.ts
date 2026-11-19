import type {
  CreateCheckoutInput,
  CreateCheckoutResult,
  PaymentProvider,
  WebhookResult,
} from "./types.js";

export class StubPaymentProvider implements PaymentProvider {
  readonly name = "stub";

  async createCheckoutSession(
    _input: CreateCheckoutInput,
  ): Promise<CreateCheckoutResult> {
    throw new Error(
      "Payment checkout is not enabled in Phase 1 (PAYMENT_PROVIDER=stub)",
    );
  }

  async verifyAndParseWebhook(
    _rawBody: Buffer,
    _signatureHeader: string | undefined,
  ): Promise<WebhookResult> {
    return { type: "ignored" };
  }
}
