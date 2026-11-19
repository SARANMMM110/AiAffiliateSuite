import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/studio/empty-state";
import { LoadingBlock } from "@/components/studio/loading-block";
import { PageHeader } from "@/components/studio/page-header";
import {
  listReadyPersonalVoices,
  pickReadyPersonalVoice,
} from "@/lib/personal-voice";
import { ApiClientError } from "@/services/api";
import * as videosApi from "@/services/videos";
import * as voicesApi from "@/services/voices";

export function VideoLibraryPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const videos = useQuery({ queryKey: ["videos"], queryFn: videosApi.listVideos });
  const voices = useQuery({ queryKey: ["voices"], queryFn: voicesApi.listVoices });

  const readyVoices = useMemo(
    () => listReadyPersonalVoices(voices.data?.items ?? []),
    [voices.data?.items],
  );
  const personalVoice = useMemo(
    () => pickReadyPersonalVoice(voices.data?.items ?? []),
    [voices.data?.items],
  );
  const voiceReady = readyVoices.length > 0;

  const filtered = useMemo(() => {
    const items = videos.data?.items ?? [];
    const q = search.trim().toLowerCase();
    return items
      .filter((v) => (statusFilter === "ALL" ? true : v.status === statusFilter))
      .filter((v) => {
        if (!q) return true;
        return (
          v.title.toLowerCase().includes(q) ||
          (v.productName ?? "").toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [videos.data?.items, search, statusFilter]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => videosApi.deleteVideo(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["videos"] }),
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Delete failed"),
  });

  return (
    <div className="grid gap-6" data-testid="video-library">
      <PageHeader
        eyebrow="Video Studio"
        title="Videos"
        description="Create and manage product videos."
        actions={
          <Button
            data-testid="create-new-video"
            disabled={!voiceReady}
            onClick={() => {
              if (!voiceReady) return;
              navigate("/app/videos/new");
            }}
          >
            + Create New Video
          </Button>
        }
      />

      {!voices.isLoading && !voiceReady ? (
        <Alert tone="error" data-testid="voice-gate-notice">
          <p className="font-medium">
            Your personal AI voice is not ready yet. Complete Voice Training
            before creating videos.
          </p>
          <p className="mt-1 text-sm">
            Create your personal AI voice before making a video. Complete Voice
            Training to unlock Video Studio.
          </p>
          <div className="mt-3">
            <Link to="/app/voice">
              <Button data-testid="create-my-voice">Create My Voice</Button>
            </Link>
          </div>
        </Alert>
      ) : null}

      {voiceReady ? (
        <Alert tone="success" data-testid="voice-ready-notice">
          {readyVoices.length === 1
            ? `Personal voice ready: ${personalVoice?.name}. Use it for narration, or pick an edited variant if you saved one.`
            : `${readyVoices.length} personal voices ready (trained + any edited variants).`}{" "}
          Choose which voice to use when creating or rendering a video.
        </Alert>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Card tone="quiet" padding="sm" className="flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <Input
            label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Title or product name"
            data-testid="video-search"
          />
        </div>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-ink-soft">Status</span>
          <select
            className="rounded-xl border border-line p-2"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            data-testid="video-status-filter"
          >
            <option value="ALL">All</option>
            <option value="DRAFT">Draft</option>
            <option value="SCRIPT_READY">Script Generated</option>
            <option value="GENERATING_ASSETS">Generating Assets</option>
            <option value="READY_TO_RENDER">Ready to Render</option>
            <option value="RENDERING">Rendering</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
          </select>
        </label>
        <Button
          variant="secondary"
          onClick={() => void videos.refetch()}
          data-testid="video-refresh"
        >
          Refresh
        </Button>
      </Card>

      {videos.isLoading ? <LoadingBlock label="Loading videos…" rows={2} /> : null}
      {videos.isError ? (
        <Alert tone="error">Failed to load videos.</Alert>
      ) : null}

      {!videos.isLoading && filtered.length === 0 ? (
        <EmptyState
          data-testid="videos-empty"
          title="No videos created yet."
          description="Start from a product URL."
          action={
            <Button
              disabled={!voiceReady}
              onClick={() => voiceReady && navigate("/app/videos/new")}
            >
              + Create New Video
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-4">
        {filtered.map((video) => (
          <Card
            key={video.id}
            className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
            data-testid={`video-card-${video.id}`}
          >
            <div>
              <p className="font-semibold">{video.title}</p>
              <p className="text-sm text-ink-soft">
                {video.productName ?? "Untitled product"} · {video.videoType} ·{" "}
                {video.sceneCount} scenes · {video.status}
              </p>
              <p className="text-xs text-ink-soft">
                Created {new Date(video.createdAt).toLocaleString()} · Updated{" "}
                {new Date(video.updatedAt).toLocaleString()}
                {video.hasRender ? " · Render ready" : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/app/videos/${video.id}`}>
                <Button variant="secondary">
                  {video.status === "COMPLETED" ? "Open" : "Continue Editing"}
                </Button>
              </Link>
              {video.hasRender ? (
                <a href={`/api/videos/${video.id}/download`}>
                  <Button variant="secondary">Download</Button>
                </a>
              ) : null}
              <Button
                variant="ghost"
                onClick={() =>
                  void videosApi.duplicateVideo(video.id).then(() =>
                    qc.invalidateQueries({ queryKey: ["videos"] }),
                  )
                }
              >
                Duplicate
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm("Delete this video project?")) {
                    deleteMutation.mutate(video.id);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
