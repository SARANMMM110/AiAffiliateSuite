import type {
  CreditBalance,
  CreditPurchaseEnquiry,
  CreditTransactionDto,
  Paginated,
} from "@aas/shared";
import { apiRequest } from "./api";

export async function fetchCreditBalance() {
  return apiRequest<CreditBalance>("/api/credits/balance");
}

export async function fetchCreditTransactions() {
  return apiRequest<{ items: CreditTransactionDto[] }>(
    "/api/credits/transactions",
  );
}

export async function listMyCreditPurchaseEnquiries(params?: {
  page?: number;
  pageSize?: number;
}) {
  const sp = new URLSearchParams();
  sp.set("page", String(params?.page ?? 1));
  sp.set("pageSize", String(params?.pageSize ?? 20));
  return apiRequest<Paginated<CreditPurchaseEnquiry>>(
    `/api/credits/purchase-enquiries?${sp.toString()}`,
  );
}

export async function createCreditPurchaseEnquiry(body: {
  creditsRequested: number;
  note?: string;
}) {
  return apiRequest<{ enquiry: CreditPurchaseEnquiry }>(
    "/api/credits/purchase-enquiries",
    { method: "POST", body },
  );
}
