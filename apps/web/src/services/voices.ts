import {
  OPENAI_BUILTIN_VOICE_ACKNOWLEDGMENT,
  type CreateBuiltInVoiceProfileInput,
  type OpenAIBuiltinVoiceId,
  type VoiceQualityControls,
  type VoiceProfileSummary,
} from "@aas/shared";
import { apiRequest } from "./api";

export type VoiceDetail = VoiceProfileSummary & {
  previewAssetId?: string | null;
  previewUrl?: string | null;
  analysis?: unknown;
  preferredSettings?: VoiceQualityControls | null;
  savedConfigurations?: Array<{
    id: string;
    name: string;
    settings: VoiceQualityControls;
    createdAt: string;
    updatedAt: string;
  }>;
};

export async function listVoices() {
  return apiRequest<{ items: VoiceProfileSummary[] }>("/api/voices");
}

export async function createVoice(input: {
  name: string;
  consentConfirmed: true;
  consentStatement?: string;
}) {
  return apiRequest<{ voice: VoiceProfileSummary }>("/api/voices", {
    method: "POST",
    body: input,
  });
}

export async function createBuiltInVoice(input: {
  builtInVoiceId: OpenAIBuiltinVoiceId;
  aiGeneratedAcknowledged: true;
  name?: string;
  acknowledgmentStatement?: string;
}) {
  const body: CreateBuiltInVoiceProfileInput = {
    builtInVoiceId: input.builtInVoiceId,
    aiGeneratedAcknowledged: true,
    acknowledgmentStatement:
      input.acknowledgmentStatement?.trim() ||
      OPENAI_BUILTIN_VOICE_ACKNOWLEDGMENT,
    ...(input.name?.trim() ? { name: input.name.trim() } : {}),
  };
  return apiRequest<{ voice: VoiceProfileSummary }>("/api/voices/built-in", {
    method: "POST",
    body,
  });
}

export async function renameVoice(id: string, name: string) {
  return apiRequest<{ voice: VoiceProfileSummary }>(`/api/voices/${id}`, {
    method: "PATCH",
    body: { name },
  });
}

export async function updateVoiceSettings(
  id: string,
  preferredSettings: VoiceQualityControls,
) {
  return apiRequest<{ voice: VoiceDetail }>(`/api/voices/${id}`, {
    method: "PATCH",
    body: { preferredSettings },
  });
}

export async function saveVoiceConfiguration(
  id: string,
  input: { name: string; settings: VoiceQualityControls },
) {
  return apiRequest<{ voice: VoiceDetail; configurationId: string }>(
    `/api/voices/${id}/configurations`,
    { method: "POST", body: input },
  );
}

/** Save edited delivery controls as a separate READY personal voice. */
export async function cloneVoiceVariant(
  id: string,
  input: { name: string; settings: VoiceQualityControls },
) {
  return apiRequest<{ voice: VoiceDetail }>(`/api/voices/${id}/variants`, {
    method: "POST",
    body: input,
  });
}

export async function deleteVoice(id: string) {
  return apiRequest<{ deleted: boolean }>(`/api/voices/${id}`, {
    method: "DELETE",
  });
}

export async function trainVoice(id: string, sample: Blob, filename: string) {
  const csrf = document.cookie
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith("aas_csrf="))
    ?.slice("aas_csrf=".length);

  const form = new FormData();
  form.append("sample", sample, filename);

  const res = await fetch(`/api/voices/${id}/train`, {
    method: "POST",
    credentials: "include",
    headers: csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {},
    body: form,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message ?? "Training failed");
  }
  return json.data as {
    trainingJob: { id: string; status: string; backgroundJobId: string };
    analysis?: unknown;
  };
}

export async function getTrainingStatus(id: string) {
  return apiRequest<{
    status: string;
    jobStatus: string | null;
    job: { id: string; status: string; errorMessage: string | null } | null;
  }>(`/api/voices/${id}/training-status`);
}

export async function previewVoice(
  id: string,
  text: string,
  settings?: VoiceQualityControls,
) {
  return apiRequest<{ jobId: string; status: string }>(
    `/api/voices/${id}/preview`,
    {
      method: "POST",
      body: settings ? { text, settings } : { text },
    },
  );
}

export async function getVoice(id: string) {
  return apiRequest<{
    voice: VoiceDetail;
    trainingJobs: Array<{
      id: string;
      status: string;
      errorMessage: string | null;
    }>;
  }>(`/api/voices/${id}`);
}
