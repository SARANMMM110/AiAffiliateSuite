import type { Paginated } from "@aas/shared";
import { apiRequest } from "./api";

export type AdminUserListItem = {
  id: string;
  email: string;
  fullName: string | null;
  role: "USER" | "ADMIN";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  creditBalance: number;
};

export type AdminUserDetail = {
  user: {
    id: string;
    email: string;
    fullName: string | null;
    role: "USER" | "ADMIN";
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    creditBalance: number;
    counts: {
      projects: number;
      pages: number;
      videoProjects: number;
      emailCampaigns: number;
      backgroundJobs: number;
    };
  };
  recentLedger: Array<{
    id: string;
    type: string;
    amount: number;
    previousBalance: number;
    resultingBalance: number;
    description: string;
    referenceId: string | null;
    metadata?: unknown;
    createdAt: string;
  }>;
};

export type AdminJobListItem = {
  id: string;
  userId: string;
  type: string;
  status: string;
  progress: number;
  attemptCount: number;
  maxAttempts: number;
  resourceType: string | null;
  resourceId: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  finishedAt: string | null;
};

export type CreditAdjustResult = {
  balance: number;
  transaction: {
    id: string;
    type: string;
    amount: number;
    previousBalance: number;
    resultingBalance: number;
    description: string;
    createdAt: string;
  };
};

export function listAdminUsers(params: {
  page?: number;
  pageSize?: number;
  q?: string;
  signal?: AbortSignal;
}) {
  const sp = new URLSearchParams();
  sp.set("page", String(params.page ?? 1));
  sp.set("pageSize", String(params.pageSize ?? 20));
  if (params.q?.trim()) sp.set("q", params.q.trim());
  return apiRequest<Paginated<AdminUserListItem>>(
    `/api/admin/users?${sp.toString()}`,
    { signal: params.signal },
  );
}

export function getAdminUser(userId: string, signal?: AbortSignal) {
  return apiRequest<AdminUserDetail>(`/api/admin/users/${userId}`, { signal });
}

export function adjustAdminUserCredits(
  userId: string,
  body: { amount: number; description: string },
) {
  return apiRequest<CreditAdjustResult>(
    `/api/admin/users/${userId}/credits/adjust`,
    { method: "POST", body },
  );
}

export function listAdminJobs(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  signal?: AbortSignal;
}) {
  const sp = new URLSearchParams();
  sp.set("page", String(params.page ?? 1));
  sp.set("pageSize", String(params.pageSize ?? 20));
  if (params.status) sp.set("status", params.status);
  return apiRequest<Paginated<AdminJobListItem>>(
    `/api/admin/jobs?${sp.toString()}`,
    { signal: params.signal },
  );
}

export function listAdminPlans(signal?: AbortSignal) {
  return apiRequest<{ plans: import("@aas/shared").Plan[] }>("/api/admin/plans", {
    signal,
  });
}

export function updateAdminPlanCredits(
  planCode: import("@aas/shared").PlanCode,
  monthlyCredits: number,
) {
  return apiRequest<{ plan: import("@aas/shared").Plan }>(
    `/api/admin/plans/${planCode}/credits`,
    { method: "PATCH", body: { monthlyCredits } },
  );
}

export function listAdminCreditEnquiries(params?: {
  page?: number;
  pageSize?: number;
  status?: import("@aas/shared").CreditPurchaseEnquiryStatus;
  signal?: AbortSignal;
}) {
  const sp = new URLSearchParams();
  sp.set("page", String(params?.page ?? 1));
  sp.set("pageSize", String(params?.pageSize ?? 20));
  if (params?.status) sp.set("status", params.status);
  return apiRequest<
    import("@aas/shared").Paginated<import("@aas/shared").CreditPurchaseEnquiry>
  >(`/api/admin/credit-enquiries?${sp.toString()}`, {
    signal: params?.signal,
  });
}

export function updateAdminCreditEnquiry(
  enquiryId: string,
  body: {
    status?: import("@aas/shared").CreditPurchaseEnquiryStatus;
    adminNote?: string | null;
  },
) {
  return apiRequest<{ enquiry: import("@aas/shared").CreditPurchaseEnquiry }>(
    `/api/admin/credit-enquiries/${enquiryId}`,
    { method: "PATCH", body },
  );
}

export function fulfillAdminCreditEnquiry(enquiryId: string) {
  return apiRequest<{
    enquiry: import("@aas/shared").CreditPurchaseEnquiry;
    balance: number;
  }>(`/api/admin/credit-enquiries/${enquiryId}/fulfill`, { method: "POST" });
}

export function listAdminInvites(params?: {
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}) {
  const sp = new URLSearchParams();
  sp.set("page", String(params?.page ?? 1));
  sp.set("pageSize", String(params?.pageSize ?? 20));
  return apiRequest<Paginated<import("@aas/shared").RegistrationInvite>>(
    `/api/admin/invites?${sp.toString()}`,
    { signal: params?.signal },
  );
}

export function createAdminInvite(body: {
  planCode: import("@aas/shared").PlanCode;
  label?: string;
  email?: string;
  maxUses?: number;
  expiresInDays?: number;
}) {
  return apiRequest<{
    invite: import("@aas/shared").RegistrationInvite;
    rawToken: string;
  }>("/api/admin/invites", { method: "POST", body });
}

export function revokeAdminInvite(inviteId: string) {
  return apiRequest<{ invite: import("@aas/shared").RegistrationInvite }>(
    `/api/admin/invites/${inviteId}/revoke`,
    { method: "POST" },
  );
}

export function getAccessRequestEmail(signal?: AbortSignal) {
  return apiRequest<{ email: string }>(
    "/api/admin/settings/access-request-email",
    { signal },
  );
}

export function updateAccessRequestEmail(email: string) {
  return apiRequest<{ email: string }>(
    "/api/admin/settings/access-request-email",
    { method: "PATCH", body: { email } },
  );
}
