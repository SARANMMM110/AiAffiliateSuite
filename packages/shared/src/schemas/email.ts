import { z } from "zod";

export const SubscriberStatusSchema = z.enum([
  "ACTIVE",
  "UNSUBSCRIBED",
  "BOUNCED",
  "COMPLAINED",
  "SUPPRESSED",
]);
export type SubscriberStatus = z.infer<typeof SubscriberStatusSchema>;

export const ConsentTypeSchema = z.enum(["MARKETING", "TRANSACTIONAL"]);
export const ConsentActionSchema = z.enum(["GRANTED", "WITHDRAWN", "UPDATED"]);

export const EmailCampaignLifecycleSchema = z.enum([
  "DRAFT",
  "SCHEDULED",
  "QUEUED",
  "SENDING",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
  "FAILED",
]);

export const SegmentFieldSchema = z.enum([
  "email",
  "firstName",
  "lastName",
  "status",
  "listId",
  "tagId",
  "createdAt",
  "consentAt",
  "marketingConsent",
]);

export const SegmentOperatorSchema = z.enum([
  "eq",
  "neq",
  "contains",
  "startsWith",
  "in",
  "notIn",
  "before",
  "after",
  "isTrue",
  "isFalse",
]);

export const SegmentConditionSchema = z.object({
  field: SegmentFieldSchema,
  op: SegmentOperatorSchema,
  value: z.union([z.string(), z.boolean(), z.array(z.string())]).optional(),
});

export const SegmentDefinitionSchema = z.object({
  combinator: z.enum(["and", "or"]).default("and"),
  conditions: z.array(SegmentConditionSchema).min(1).max(20),
});
export type SegmentDefinition = z.infer<typeof SegmentDefinitionSchema>;

export const CreateSubscriberSchema = z.object({
  email: z.string().trim().email().max(320),
  firstName: z.string().trim().max(120).optional(),
  lastName: z.string().trim().max(120).optional(),
  source: z.string().trim().max(120).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
  marketingConsent: z.boolean().optional(),
  consentSource: z.string().trim().max(120).optional(),
  consentMethod: z.string().trim().max(120).optional(),
  tagIds: z.array(z.string().uuid()).max(50).optional(),
  listIds: z.array(z.string().uuid()).max(50).optional(),
});
export type CreateSubscriberInput = z.infer<typeof CreateSubscriberSchema>;

export const UpdateSubscriberSchema = z.object({
  email: z.string().trim().email().max(320).optional(),
  firstName: z.string().trim().max(120).nullable().optional(),
  lastName: z.string().trim().max(120).nullable().optional(),
  source: z.string().trim().max(120).nullable().optional(),
  customFields: z.record(z.string(), z.unknown()).nullable().optional(),
  status: SubscriberStatusSchema.optional(),
});
export type UpdateSubscriberInput = z.infer<typeof UpdateSubscriberSchema>;

export const SubscriberQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: SubscriberStatusSchema.optional(),
  tagId: z.string().uuid().optional(),
  listId: z.string().uuid().optional(),
});

export const CreateEmailListSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
});
export type CreateEmailListInput = z.infer<typeof CreateEmailListSchema>;

export const UpdateEmailListSchema = CreateEmailListSchema.partial();

export const ListMembersSchema = z.object({
  subscriberIds: z.array(z.string().uuid()).min(1).max(500),
});

export const CreateEmailTagSchema = z.object({
  name: z.string().trim().min(1).max(80),
});
export const UpdateEmailTagSchema = CreateEmailTagSchema;

export const TagAssignSchema = z.object({
  tagIds: z.array(z.string().uuid()).min(1).max(50),
});

export const CreateSegmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  definition: SegmentDefinitionSchema,
});
export type CreateSegmentInput = z.infer<typeof CreateSegmentSchema>;
export const UpdateSegmentSchema = CreateSegmentSchema.partial();

export const ConsentUpdateSchema = z.object({
  marketingConsent: z.boolean(),
  source: z.string().trim().max(120).optional(),
  method: z.string().trim().max(120).optional(),
  evidence: z.string().trim().max(500).optional(),
});

export const OptInFormDesignSchema = z.object({
  headline: z.string().trim().max(160).default("Join Our Newsletter"),
  subheadline: z
    .string()
    .trim()
    .max(400)
    .default("Get the latest tips and updates delivered to your inbox."),
  headlineColor: z.string().trim().max(32).default("#0f172a"),
  headlineSize: z.string().trim().max(16).default("24px"),
  subheadlineColor: z.string().trim().max(32).default("#64748b"),
  subheadlineSize: z.string().trim().max(16).default("15px"),
  buttonText: z.string().trim().max(80).default("Subscribe Now"),
  buttonColor: z.string().trim().max(32).default("#0284c7"),
  buttonTextColor: z.string().trim().max(32).default("#ffffff"),
  formBackground: z.string().trim().max(32).default("#ffffff"),
  inputBackground: z.string().trim().max(32).default("#f8fafc"),
  cornerRadius: z.string().trim().max(16).default("16px"),
});
export type OptInFormDesign = z.infer<typeof OptInFormDesignSchema>;

export const CreateSubscriptionFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  listId: z.string().uuid().optional().nullable(),
  requireConsent: z.boolean().default(true),
  doubleOptIn: z.boolean().default(false),
  successMessage: z.string().trim().max(200).optional(),
  isActive: z.boolean().optional(),
  design: OptInFormDesignSchema.partial().optional(),
});
export type CreateSubscriptionFormInput = z.infer<
  typeof CreateSubscriptionFormSchema
>;

export const UpdateSubscriptionFormSchema = CreateSubscriptionFormSchema.partial();
export type UpdateSubscriptionFormInput = z.infer<
  typeof UpdateSubscriptionFormSchema
>;

export const PublicSubscribeSchema = z.object({
  email: z.string().trim().email().max(320),
  firstName: z.string().trim().max(120).optional(),
  lastName: z.string().trim().max(120).optional(),
  consent: z.boolean(),
});

export const CreateEmailTemplateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().max(80).optional(),
  subject: z.string().trim().min(1).max(200),
  previewText: z.string().trim().max(200).optional(),
  htmlContent: z.string().min(1).max(200_000),
  textContent: z.string().min(1).max(100_000),
});
export type CreateEmailTemplateInput = z.infer<typeof CreateEmailTemplateSchema>;
export const UpdateEmailTemplateSchema = CreateEmailTemplateSchema.partial();

export const CreateEmailDraftSchema = z.object({
  name: z.string().trim().min(1).max(160),
  subject: z.string().trim().min(1).max(200),
  previewText: z.string().trim().max(200).optional(),
  fromName: z.string().trim().max(120).optional(),
  fromEmail: z.string().trim().email().max(320).optional(),
  replyTo: z.string().trim().email().max(320).optional(),
  htmlContent: z.string().min(1).max(200_000),
  textContent: z.string().min(1).max(100_000),
  templateId: z.string().uuid().optional(),
});
export type CreateEmailDraftInput = z.infer<typeof CreateEmailDraftSchema>;
export const UpdateEmailDraftSchema = CreateEmailDraftSchema.partial();

export const CampaignAudienceSchema = z.object({
  listIds: z.array(z.string().uuid()).max(50).optional(),
  segmentIds: z.array(z.string().uuid()).max(20).optional(),
  tagIds: z.array(z.string().uuid()).max(50).optional(),
  subscriberIds: z.array(z.string().uuid()).max(500).optional(),
});

export const CreateEmailCampaignSchema = z.object({
  name: z.string().trim().min(1).max(160),
  subject: z.string().trim().min(1).max(200),
  previewText: z.string().trim().max(200).optional(),
  fromName: z.string().trim().max(120).optional(),
  fromEmail: z.string().trim().email().max(320).optional(),
  replyTo: z.string().trim().email().max(320).optional(),
  htmlContent: z.string().min(1).max(200_000),
  textContent: z.string().min(1).max(100_000),
  audience: CampaignAudienceSchema.default({}),
  timezone: z.string().trim().max(80).optional(),
});
export type CreateEmailCampaignInput = z.infer<typeof CreateEmailCampaignSchema>;
export const UpdateEmailCampaignSchema = CreateEmailCampaignSchema.partial();

export const ScheduleCampaignSchema = z.object({
  scheduledAt: z.string().datetime(),
  timezone: z.string().trim().max(80).default("UTC"),
});

export const CreateAutomationSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).optional(),
  triggerType: z.enum([
    "list_join",
    "subscription_complete",
    "tag_added",
    "segment_enter",
    "manual",
  ]),
  triggerConfig: z.record(z.string(), z.unknown()).optional(),
  steps: z
    .array(
      z.object({
        order: z.number().int().nonnegative(),
        type: z.enum([
          "SEND_EMAIL",
          "WAIT",
          "ADD_TAG",
          "REMOVE_TAG",
          "ADD_TO_LIST",
          "REMOVE_FROM_LIST",
          "CONDITION",
        ]),
        config: z.record(z.string(), z.unknown()),
      }),
    )
    .max(50)
    .default([]),
});
export type CreateAutomationInput = z.infer<typeof CreateAutomationSchema>;

export const EnrollAutomationSchema = z.object({
  subscriberIds: z.array(z.string().uuid()).min(1).max(200),
});

export const AiEmailAssistKindSchema = z.enum([
  "welcome",
  "promotional",
  "announcement",
  "newsletter",
  "follow_up",
  "educational",
  "reengagement",
  "nurture",
  "subject_lines",
  "rewrite",
  "expand",
  "shorten",
  "tone",
  "cta",
  "grammar",
  "audience_adapt",
  "campaign_analysis",
]);

export const AiEmailAssistSchema = z.object({
  kind: AiEmailAssistKindSchema,
  topic: z.string().trim().min(3).max(500).optional(),
  content: z.string().trim().max(50_000).optional(),
  tone: z.string().trim().max(80).optional(),
  audience: z.string().trim().max(300).optional(),
  productName: z.string().trim().max(200).optional(),
  campaignId: z.string().uuid().optional(),
  metricsSummary: z.string().trim().max(4000).optional(),
});
export type AiEmailAssistInput = z.infer<typeof AiEmailAssistSchema>;

export const AnalyticsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  campaignId: z.string().uuid().optional(),
});

export const PERSONALIZATION_VARS = [
  "subscriber.firstName",
  "subscriber.lastName",
  "subscriber.email",
  "sender.name",
  "unsubscribe_url",
] as const;

export const EmailEncryptionSchema = z.enum(["None", "SSL/TLS", "STARTTLS"]);
export type EmailEncryption = z.infer<typeof EmailEncryptionSchema>;

const optionalEmail = z.union([
  z.string().trim().email().max(320),
  z.literal(""),
  z.null(),
]);

export const UpsertEmailDeliverySettingsSchema = z.object({
  fromName: z.string().trim().max(120).optional().nullable(),
  fromEmail: optionalEmail.optional(),
  replyToEmail: optionalEmail.optional(),
  physicalAddress: z.string().trim().max(500).optional().nullable(),
  smtpHost: z.string().trim().max(255).optional().nullable(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUsername: z.string().trim().max(255).optional().nullable(),
  /** Omit or empty to keep the stored password. */
  smtpPassword: z.string().max(500).optional().nullable(),
  smtpEncryption: EmailEncryptionSchema.optional(),
  emailsPerMinute: z.coerce.number().int().min(1).max(600).optional(),
  imapHost: z.string().trim().max(255).optional().nullable(),
  imapPort: z.coerce.number().int().min(1).max(65535).optional(),
  imapUsername: z.string().trim().max(255).optional().nullable(),
  /** Omit or empty to keep the stored password. */
  imapPassword: z.string().max(500).optional().nullable(),
  imapEncryption: EmailEncryptionSchema.optional(),
});
export type UpsertEmailDeliverySettingsInput = z.infer<
  typeof UpsertEmailDeliverySettingsSchema
>;

export const EmailDeliverySettingsPublicSchema = z.object({
  fromName: z.string().nullable(),
  fromEmail: z.string().nullable(),
  replyToEmail: z.string().nullable(),
  physicalAddress: z.string().nullable(),
  smtpHost: z.string().nullable(),
  smtpPort: z.number().int(),
  smtpUsername: z.string().nullable(),
  smtpPasswordSet: z.boolean(),
  smtpEncryption: EmailEncryptionSchema,
  emailsPerMinute: z.number().int(),
  emailsPerHour: z.number().int(),
  imapHost: z.string().nullable(),
  imapPort: z.number().int(),
  imapUsername: z.string().nullable(),
  imapPasswordSet: z.boolean(),
  imapEncryption: EmailEncryptionSchema,
});
export type EmailDeliverySettingsPublic = z.infer<
  typeof EmailDeliverySettingsPublicSchema
>;
