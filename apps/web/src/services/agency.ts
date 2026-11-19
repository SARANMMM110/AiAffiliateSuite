import type {
  AgencyMembership,
  AgencyCreateSubUserInput,
  AgencyInviteSubUserInput,
  Tier1PlanCode,
} from "@aas/shared";
import { apiRequest } from "./api";

export function listAgencyMembers(signal?: AbortSignal) {
  return apiRequest<{ members: AgencyMembership[] }>("/api/agency/members", {
    signal,
  });
}

export function inviteAgencyMember(body: AgencyInviteSubUserInput) {
  return apiRequest<{
    membership: AgencyMembership;
    inviteUrl: string;
    deliveryMethod: "link" | "email";
    emailSent: boolean;
    emailError: string | null;
  }>("/api/agency/members/invite", { method: "POST", body });
}

export function createAgencyMember(body: AgencyCreateSubUserInput) {
  return apiRequest<{ membership: AgencyMembership; userId: string }>(
    "/api/agency/members",
    { method: "POST", body },
  );
}

export function changeAgencyMemberPlan(
  membershipId: string,
  planCode: Tier1PlanCode,
) {
  return apiRequest<{ membership: AgencyMembership }>(
    `/api/agency/members/${membershipId}/plan`,
    { method: "PATCH", body: { planCode } },
  );
}
