import type { AiKeysStatus, UpdateAiKeysInput } from "@aas/shared";
import { apiRequest } from "./api";

export async function getAiKeys() {
  return apiRequest<{ aiKeys: AiKeysStatus }>("/api/users/me/ai-keys");
}

export async function updateAiKeys(input: UpdateAiKeysInput) {
  return apiRequest<{ aiKeys: AiKeysStatus }>("/api/users/me/ai-keys", {
    method: "PUT",
    body: input,
  });
}
