import type {
  ConnectWhitelabelDomainInput,
  UpdateWhitelabelBrandInput,
  WhitelabelDnsRecord,
  WhitelabelDomain,
  WhitelabelPublicBrand,
} from "@aas/shared";
import { apiRequest } from "./api";

export type DnsGuide = {
  domain?: WhitelabelDomain;
  records: WhitelabelDnsRecord[];
  serverIp: string | null;
  platformHostname: string;
  allowForce: boolean;
};

export function listWhitelabelDomains(signal?: AbortSignal) {
  return apiRequest<{ domains: WhitelabelDomain[] }>("/api/whitelabel/domains", {
    signal,
  });
}

export function connectWhitelabelDomain(body: ConnectWhitelabelDomainInput) {
  return apiRequest<{ domain: WhitelabelDomain } & DnsGuide>(
    "/api/whitelabel/domains",
    { method: "POST", body },
  );
}

export function fetchDnsGuide(domainId: string) {
  return apiRequest<DnsGuide>(`/api/whitelabel/domains/${domainId}/dns-guide`);
}

export function markDnsDone(domainId: string, notes?: string) {
  return apiRequest<{ domain: WhitelabelDomain }>(
    `/api/whitelabel/domains/${domainId}/dns-done`,
    { method: "POST", body: { notes: notes || null } },
  );
}

export function verifyWhitelabelDomain(domainId: string, force = false) {
  return apiRequest<{ domain: WhitelabelDomain }>(
    `/api/whitelabel/domains/${domainId}/verify`,
    { method: "POST", body: { force } },
  );
}

export function disconnectWhitelabelDomain(domainId: string) {
  return apiRequest<{ domain: WhitelabelDomain }>(
    `/api/whitelabel/domains/${domainId}/disconnect`,
    { method: "POST", body: {} },
  );
}

export function updateWhitelabelBrand(
  domainId: string,
  body: UpdateWhitelabelBrandInput,
) {
  return apiRequest<{ domain: WhitelabelDomain }>(
    `/api/whitelabel/domains/${domainId}/branding`,
    { method: "PATCH", body },
  );
}

export function fetchPublicBrand(hostname: string, signal?: AbortSignal) {
  const q = encodeURIComponent(hostname);
  return apiRequest<{ brand: WhitelabelPublicBrand | null }>(
    `/api/whitelabel/public-brand?hostname=${q}`,
    { signal },
  );
}
