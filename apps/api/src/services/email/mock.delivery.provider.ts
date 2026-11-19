import { randomUUID } from "node:crypto";
import type {
  EmailDeliveryProvider,
  OutboundEmailMessage,
  DeliveryProviderResult,
} from "./delivery.types.js";

/** In-memory mock — never contacts a network. Used for tests and default runtime. */
const sent: OutboundEmailMessage[] = [];

export function getMockSentEmails(): OutboundEmailMessage[] {
  return [...sent];
}

export function clearMockSentEmails(): void {
  sent.length = 0;
}

export function createMockDeliveryProvider(): EmailDeliveryProvider {
  return {
    key: "mock",
    isConfigured() {
      return true;
    },
    async send(message: OutboundEmailMessage): Promise<DeliveryProviderResult> {
      if (!message.to.includes("@")) {
        return { ok: false, permanent: true, error: "Invalid recipient" };
      }
      sent.push(message);
      return {
        ok: true,
        accepted: true,
        providerMessageId: `mock_${randomUUID()}`,
      };
    },
  };
}
