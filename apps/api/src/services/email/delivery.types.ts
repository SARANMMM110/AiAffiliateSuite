export type OutboundEmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  idempotencyKey: string;
};

export type DeliveryProviderResult =
  | {
      ok: true;
      providerMessageId: string;
      accepted: true;
    }
  | {
      ok: false;
      permanent: boolean;
      error: string;
    };

export type EmailDeliveryProvider = {
  readonly key: string;
  isConfigured(): boolean;
  send(message: OutboundEmailMessage): Promise<DeliveryProviderResult>;
};
