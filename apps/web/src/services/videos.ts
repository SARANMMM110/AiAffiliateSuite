import type { VideoProjectSummary } from "@aas/shared";
import { apiRequest } from "./api";

export async function listVideos() {
  return apiRequest<{ items: VideoProjectSummary[] }>("/api/videos");
}

export async function createVideo(input: Record<string, unknown>) {
  return apiRequest<{ video: VideoProjectSummary }>("/api/videos", {
    method: "POST",
    body: input,
  });
}

export async function getVideo(id: string) {
  return apiRequest<{ video: Record<string, unknown> }>(`/api/videos/${id}`);
}

export async function updateVideo(id: string, input: Record<string, unknown>) {
  return apiRequest<{ video: VideoProjectSummary }>(`/api/videos/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteVideo(id: string) {
  return apiRequest<{ deleted: boolean }>(`/api/videos/${id}`, {
    method: "DELETE",
  });
}

export async function duplicateVideo(id: string) {
  return apiRequest<{ video: VideoProjectSummary }>(`/api/videos/${id}/duplicate`, {
    method: "POST",
  });
}

export async function analyzeVideo(id: string) {
  return apiRequest<{ jobId: string }>(`/api/videos/${id}/analyze`, {
    method: "POST",
  });
}

export async function generateScript(id: string) {
  return apiRequest<{ jobId: string }>(`/api/videos/${id}/script`, {
    method: "POST",
  });
}

export async function updateScene(
  videoId: string,
  sceneId: string,
  input: Record<string, unknown>,
) {
  return apiRequest<{ scene: Record<string, unknown> }>(
    `/api/videos/${videoId}/scenes/${sceneId}`,
    { method: "PATCH", body: input },
  );
}

export async function generateSceneImage(videoId: string, sceneId: string) {
  return apiRequest<{ jobId: string; status: string }>(
    `/api/videos/${videoId}/scenes/${sceneId}/generate-image`,
    { method: "POST" },
  );
}

export async function generateSceneAudio(videoId: string, sceneId: string) {
  return apiRequest<{ jobId: string; status: string }>(
    `/api/videos/${videoId}/scenes/${sceneId}/generate-audio`,
    { method: "POST" },
  );
}

export async function generateAll(id: string) {
  return apiRequest<{ jobId: string; totalScenes: number }>(
    `/api/videos/${id}/generate-all`,
    { method: "POST" },
  );
}

export async function renderVideo(id: string) {
  return apiRequest<{ jobId: string; renderId: string }>(
    `/api/videos/${id}/render`,
    { method: "POST" },
  );
}

export async function listVideoJobs(id: string) {
  return apiRequest<{
    items: Array<{
      id: string;
      type: string;
      status: string;
      progress: number;
      errorMessage: string | null;
    }>;
  }>(`/api/videos/${id}/jobs`);
}
