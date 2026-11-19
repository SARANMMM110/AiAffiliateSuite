import { env } from "../../config/env.js";
import type { EmailDeliveryProvider } from "./delivery.types.js";
import { createMockDeliveryProvider } from "./mock.delivery.provider.js";
import { createSmtpDeliveryProvider } from "./smtp.delivery.provider.js";

export function getMarketingDeliveryProvider(): EmailDeliveryProvider {
  const cfg = env();
  if (cfg.EMAIL_MARKETING_PROVIDER === "smtp" && cfg.EMAIL_LIVE_DELIVERY_ENABLED) {
    return createSmtpDeliveryProvider();
  }
  return createMockDeliveryProvider();
}

export function getTransactionalDeliveryProvider(): EmailDeliveryProvider {
  const cfg = env();
  if (
    cfg.EMAIL_TRANSACTIONAL_PROVIDER === "smtp" &&
    cfg.EMAIL_LIVE_DELIVERY_ENABLED
  ) {
    return createSmtpDeliveryProvider();
  }
  return createMockDeliveryProvider();
}

export function isLiveDeliveryEnabled(): boolean {
  return env().EMAIL_LIVE_DELIVERY_ENABLED === true;
}
