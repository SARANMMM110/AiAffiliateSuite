import type { PublicUser } from "@aas/shared";
import { apiRequest } from "./api";

export async function register(input: {
  email: string;
  password: string;
  fullName?: string;
  inviteToken: string;
}) {
  return apiRequest<{ user: PublicUser }>("/api/auth/register", {
    method: "POST",
    body: input,
  });
}

export async function previewInvite(token: string) {
  return apiRequest<{
    invite: {
      planCode: string;
      planName: string;
      tier: string;
      email: string | null;
      expiresAt: string | null;
    };
  }>(`/api/auth/invite/${encodeURIComponent(token)}`);
}

export async function login(input: { email: string; password: string }) {
  return apiRequest<{ user: PublicUser }>("/api/auth/login", {
    method: "POST",
    body: input,
  });
}

export async function logout() {
  return apiRequest<{ loggedOut: boolean }>("/api/auth/logout", {
    method: "POST",
  });
}

export async function fetchMe() {
  return apiRequest<{ user: PublicUser }>("/api/auth/me");
}

export async function forgotPassword(email: string) {
  return apiRequest<{ sent?: boolean; accepted?: boolean }>(
    "/api/auth/forgot-password",
    {
      method: "POST",
      body: { email },
    },
  );
}

export async function resetPassword(token: string, password: string) {
  return apiRequest<{ reset: boolean }>("/api/auth/reset-password", {
    method: "POST",
    body: { token, password },
  });
}
