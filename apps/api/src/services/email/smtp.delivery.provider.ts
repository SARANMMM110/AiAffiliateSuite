import type {
  DeliveryProviderResult,
  EmailDeliveryProvider,
  OutboundEmailMessage,
} from "./delivery.types.js";
import { env } from "../../config/env.js";
import { sendViaSmtp, smtpConfigReady } from "./smtp.transport.js";

/**
 * SMTP delivery provider. Prefers env SMTP_* when live delivery is enabled.
 * Per-user Email Setup credentials are handled in delivery.service via sendViaSmtp.
 */
export function createSmtpDeliveryProvider(): EmailDeliveryProvider {
  return {
    key: "smtp",
    isConfigured() {
      const cfg = env();
      return smtpConfigReady({
        host: cfg.SMTP_HOST ?? "",
        port: cfg.SMTP_PORT ?? 587,
      });
    },
    async send(message: OutboundEmailMessage): Promise<DeliveryProviderResult> {
      const cfg = env();
      if (!cfg.EMAIL_LIVE_DELIVERY_ENABLED) {
        return {
          ok: false,
          permanent: true,
          error:
            "Live email delivery is disabled. Set EMAIL_LIVE_DELIVERY_ENABLED=true, or configure SMTP in Email Setup.",
        };
      }
      if (!this.isConfigured()) {
        return {
          ok: false,
          permanent: true,
          error: "SMTP is not configured (SMTP_HOST / SMTP_FROM_EMAIL).",
        };
      }
      return sendViaSmtp(
        {
          host: cfg.SMTP_HOST!,
          port: cfg.SMTP_PORT ?? 587,
          username: cfg.SMTP_USER,
          password: cfg.SMTP_PASS,
          encryption: (cfg.SMTP_PORT ?? 587) === 465 ? "SSL/TLS" : "STARTTLS",
        },
        {
          ...message,
          fromEmail: message.fromEmail ?? cfg.SMTP_FROM_EMAIL ?? undefined,
          fromName: message.fromName ?? cfg.SMTP_FROM_NAME ?? undefined,
        },
      );
    },
  };
}
