import type { WriteRequestInput, WriteResult } from "@aas/shared";
import { apiRequest } from "./api";

export async function generateWriting(input: WriteRequestInput) {
  return apiRequest<{ writing: WriteResult }>("/api/writes/generate", {
    method: "POST",
    body: input,
  });
}

export async function listWritings() {
  return apiRequest<{ items: WriteResult[] }>("/api/writes");
}
