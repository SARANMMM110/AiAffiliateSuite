import { env } from "../../config/env.js";
import { StubPaymentProvider } from "./stub.provider.js";
import type { PaymentProvider } from "./types.js";

export type { PaymentProvider } from "./types.js";

/**
 * Allocate purchased credits only after webhook verification.
 * Callers must pass a stable paymentReference and treat this as idempotent
 * (unique referenceId on CreditTransaction) when payments go live.
 */
export function createPaymentProvider(): PaymentProvider {
  const cfg = env();
  if (cfg.PAYMENT_PROVIDER === "stripe") {
    // Stripe adapter deferred — refuse misconfiguration silently enabling live charges.
    if (!cfg.STRIPE_SECRET_KEY || !cfg.STRIPE_WEBHOOK_SECRET) {
      throw new Error(
        "PAYMENT_PROVIDER=stripe requires STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET",
      );
    }
    throw new Error("Stripe payment adapter is not implemented in Phase 1");
  }
  return new StubPaymentProvider();
}
