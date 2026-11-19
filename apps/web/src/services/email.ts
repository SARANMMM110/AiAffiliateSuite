import { apiRequest } from "./api";

export const emailApi = {
  overview: () => apiRequest<Record<string, unknown>>("/api/email/overview"),
  listSubscribers: (query = "") =>
    apiRequest<{ items: Subscriber[] }>(`/api/email/subscribers${query}`),
  createSubscriber: (body: Record<string, unknown>) =>
    apiRequest<{ subscriber: Subscriber }>("/api/email/subscribers", {
      method: "POST",
      body,
    }),
  updateConsent: (id: string, marketingConsent: boolean) =>
    apiRequest<{ subscriber: Subscriber }>(`/api/email/subscribers/${id}/consent`, {
      method: "POST",
      body: { marketingConsent, method: "ui" },
    }),
  deleteSubscriber: (id: string) =>
    apiRequest(`/api/email/subscribers/${id}`, { method: "DELETE" }),
  cleanSubscribers: () =>
    apiRequest<{ deleted: number }>("/api/email/subscribers/clean", {
      method: "POST",
      body: {},
    }),
  listLists: () => apiRequest<{ items: EmailList[] }>("/api/email/lists"),
  createList: (body: { name: string; description?: string }) =>
    apiRequest<{ list: EmailList }>("/api/email/lists", { method: "POST", body }),
  deleteList: (id: string) =>
    apiRequest(`/api/email/lists/${id}`, { method: "DELETE" }),
  addListMembers: (listId: string, subscriberIds: string[]) =>
    apiRequest(`/api/email/lists/${listId}/members`, {
      method: "POST",
      body: { subscriberIds },
    }),
  listTags: () => apiRequest<{ items: EmailTag[] }>("/api/email/tags"),
  createTag: (name: string) =>
    apiRequest<{ tag: EmailTag }>("/api/email/tags", {
      method: "POST",
      body: { name },
    }),
  listSegments: () =>
    apiRequest<{ items: EmailSegment[] }>("/api/email/segments"),
  createSegment: (body: Record<string, unknown>) =>
    apiRequest<{ segment: EmailSegment }>("/api/email/segments", {
      method: "POST",
      body,
    }),
  previewSegment: (definition: unknown) =>
    apiRequest<{ total: number; items: Subscriber[] }>(
      "/api/email/segments/preview",
      { method: "POST", body: { definition } },
    ),
  listTemplates: () =>
    apiRequest<{ items: EmailTemplate[] }>("/api/email/templates"),
  createDraft: (body: Record<string, unknown>) =>
    apiRequest<{ draft: EmailDraft }>("/api/email/drafts", {
      method: "POST",
      body,
    }),
  listDrafts: () => apiRequest<{ items: EmailDraft[] }>("/api/email/drafts"),
  preview: (body: Record<string, unknown>) =>
    apiRequest<{ subject: string; html: string; text: string }>(
      "/api/email/preview",
      { method: "POST", body },
    ),
  listCampaigns: () =>
    apiRequest<{ items: EmailCampaign[] }>("/api/email/campaigns"),
  createCampaign: (body: Record<string, unknown>) =>
    apiRequest<{ campaign: EmailCampaign }>("/api/email/campaigns", {
      method: "POST",
      body,
    }),
  estimateAudience: (id: string) =>
    apiRequest<Record<string, number>>(
      `/api/email/campaigns/${id}/audience-estimate`,
    ),
  sendCampaign: (id: string) =>
    apiRequest<{ campaign: EmailCampaign }>(`/api/email/campaigns/${id}/send`, {
      method: "POST",
      body: {},
    }),
  pauseCampaign: (id: string) =>
    apiRequest<{ campaign: EmailCampaign }>(
      `/api/email/campaigns/${id}/pause`,
      { method: "POST", body: {} },
    ),
  cancelCampaign: (id: string) =>
    apiRequest<{ campaign: EmailCampaign }>(
      `/api/email/campaigns/${id}/cancel`,
      { method: "POST", body: {} },
    ),
  resumeCampaign: (id: string) =>
    apiRequest<{ campaign: EmailCampaign }>(
      `/api/email/campaigns/${id}/resume`,
      { method: "POST", body: {} },
    ),
  scheduleCampaign: (id: string, scheduledAt: string, timezone = "UTC") =>
    apiRequest<{ campaign: EmailCampaign }>(
      `/api/email/campaigns/${id}/schedule`,
      { method: "POST", body: { scheduledAt, timezone } },
    ),
  listAutomations: () =>
    apiRequest<{ items: EmailAutomation[] }>("/api/email/automations"),
  listEnrollments: (automationId: string) =>
    apiRequest<{ items: AutomationEnrollment[] }>(
      `/api/email/automations/${automationId}/enrollments`,
    ),
  setAutomationStatus: (id: string, status: string) =>
    apiRequest(`/api/email/automations/${id}/status`, {
      method: "POST",
      body: { status },
    }),
  aiAssist: (body: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>("/api/email/ai/assist", {
      method: "POST",
      body,
    }),
  campaignAnalytics: (id: string) =>
    apiRequest<Record<string, unknown>>(`/api/email/analytics/campaigns/${id}`),
  growth: () =>
    apiRequest<{ items: Array<{ date: string; newSubs: number; unsubs: number }> }>(
      "/api/email/analytics/growth",
    ),
  createForm: (body: Record<string, unknown>) =>
    apiRequest<{ form: SubscriptionForm }>("/api/email/forms", {
      method: "POST",
      body,
    }),
  listForms: () =>
    apiRequest<{ items: SubscriptionForm[] }>("/api/email/forms"),
  updateForm: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ form: SubscriptionForm }>(`/api/email/forms/${id}`, {
      method: "PATCH",
      body,
    }),
  deleteForm: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/email/forms/${id}`, {
      method: "DELETE",
    }),
  getSettings: () =>
    apiRequest<{ settings: EmailDeliverySettings }>("/api/email/settings"),
  saveSettings: (body: Record<string, unknown>) =>
    apiRequest<{ settings: EmailDeliverySettings }>("/api/email/settings", {
      method: "PUT",
      body,
    }),
  testImap: () =>
    apiRequest<{ ok: boolean; message?: string; error?: string }>(
      "/api/email/settings/test-imap",
      { method: "POST", body: {} },
    ),
  sendTest: (toEmail?: string) =>
    apiRequest<{
      ok: boolean;
      message?: string;
      error?: string;
      provider?: string;
    }>("/api/email/settings/send-test", {
      method: "POST",
      body: toEmail ? { toEmail } : {},
    }),
};

export type Subscriber = {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  status: string;
  marketingConsent: boolean;
  marketingEligible?: boolean;
  createdAt: string;
  totalOpens?: number;
};

export type EmailList = {
  id: string;
  name: string;
  description?: string | null;
  subscriberCount: number;
};

export type EmailTag = { id: string; name: string; subscriberCount: number };
export type EmailSegment = {
  id: string;
  name: string;
  definition: unknown;
};
export type EmailTemplate = {
  id: string;
  name: string;
  subject: string;
  category?: string | null;
  htmlContent: string;
  textContent: string;
};
export type EmailDraft = {
  id: string;
  name: string;
  subject: string;
  htmlContent: string;
  textContent: string;
};
export type EmailCampaign = {
  id: string;
  name: string;
  status: string;
  subject: string;
  scheduledAt?: string | null;
};
export type EmailAutomation = {
  id: string;
  name: string;
  status: string;
  triggerType: string;
  isStarter?: boolean;
};
export type AutomationEnrollment = {
  id: string;
  status: string;
  subscriberId: string;
  currentStepOrder: number;
  nextRunAt?: string | null;
  createdAt: string;
  executions?: Array<{
    id: string;
    stepOrder: number;
    status: string;
    error?: string | null;
  }>;
  subscriber?: { id: string; email: string } | null;
};
export type OptInFormDesign = {
  headline: string;
  subheadline: string;
  headlineColor: string;
  headlineSize: string;
  subheadlineColor: string;
  subheadlineSize: string;
  buttonText: string;
  buttonColor: string;
  buttonTextColor: string;
  formBackground: string;
  inputBackground: string;
  cornerRadius: string;
};

export type SubscriptionForm = {
  id: string;
  name: string;
  publicKey: string;
  requireConsent: boolean;
  doubleOptIn?: boolean;
  successMessage?: string;
  isActive?: boolean;
  design?: Partial<OptInFormDesign> | null;
};

export type EmailEncryption = "None" | "SSL/TLS" | "STARTTLS";

export type EmailDeliverySettings = {
  fromName: string | null;
  fromEmail: string | null;
  replyToEmail: string | null;
  physicalAddress: string | null;
  smtpHost: string | null;
  smtpPort: number;
  smtpUsername: string | null;
  smtpPasswordSet: boolean;
  smtpEncryption: EmailEncryption;
  emailsPerMinute: number;
  emailsPerHour: number;
  imapHost: string | null;
  imapPort: number;
  imapUsername: string | null;
  imapPasswordSet: boolean;
  imapEncryption: EmailEncryption;
  liveSmtpReady?: boolean;
  deliveryMode?: "smtp" | "mock";
};
