import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/studio/page-header";
import {
  isReadyPersonalCustomVoice,
  listReadyPersonalVoices,
} from "@/lib/personal-voice";
import { ApiClientError } from "@/services/api";
import * as videosApi from "@/services/videos";
import * as voicesApi from "@/services/voices";
import { cn } from "@/lib/utils";

const FIELD_CLASS =
  "rounded-xl border border-line bg-surface px-3 py-2 font-normal text-ink outline-none transition focus:border-accent focus:ring-4 focus:ring-accent-soft";

type Scene = {
  id: string;
  order: number;
  title: string;
  narrationText: string;
  imagePrompt: string;
  imageAssetId?: string | null;
  audioAssetId?: string | null;
  durationSec?: number | null;
};

export function VideoEditorPage() {
  const { videoId } = useParams();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [script, setScript] = useState("");
  const [productName, setProductName] = useState("");
  const [productSummary, setProductSummary] = useState("");
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [productConfirmed, setProductConfirmed] = useState(false);

  const videoQuery = useQuery({
    queryKey: ["video", videoId],
    queryFn: () => videosApi.getVideo(videoId!),
    enabled: Boolean(videoId),
    refetchInterval: 2500,
  });

  const jobsQuery = useQuery({
    queryKey: ["video-jobs", videoId],
    queryFn: () => videosApi.listVideoJobs(videoId!),
    enabled: Boolean(videoId),
    refetchInterval: 2000,
  });

  const voices = useQuery({ queryKey: ["voices"], queryFn: voicesApi.listVoices });

  useEffect(() => {
    const v = videoQuery.data?.video as
      | {
          script?: string | null;
          productName?: string | null;
          productSummary?: string | null;
        }
      | undefined;
    if (!v) return;
    if (v.script) setScript(String(v.script));
    setProductName(v.productName ?? "");
    setProductSummary(v.productSummary ?? "");
  }, [
    videoQuery.data?.video?.script,
    videoQuery.data?.video?.productName,
    videoQuery.data?.video?.productSummary,
  ]);

  const video = videoQuery.data?.video as
    | {
        id: string;
        title: string;
        status: string;
        productUrl?: string;
        productName?: string | null;
        productSummary?: string | null;
        extractionNotes?: string | null;
        script?: string | null;
        voiceProfileId?: string | null;
        renderAssetId?: string | null;
        scenes: Scene[];
      }
    | undefined;

  const readyVoices = useMemo(
    () => listReadyPersonalVoices(voices.data?.items ?? []),
    [voices.data?.items],
  );

  const voiceProfile = useMemo(() => {
    const id = video?.voiceProfileId;
    if (!id) return null;
    return voices.data?.items.find((v) => v.id === id) ?? null;
  }, [video?.voiceProfileId, voices.data?.items]);

  const personalVoiceOk = voiceProfile
    ? isReadyPersonalCustomVoice(voiceProfile)
    : false;

  const voiceChangeMutation = useMutation({
    mutationFn: (nextVoiceId: string) =>
      videosApi.updateVideo(videoId!, { voiceProfileId: nextVoiceId }),
    onSuccess: () => {
      setMessage(
        "Voice updated. Re-generate scene audio (or Generate All) so narration uses the new voice before rendering.",
      );
      void qc.invalidateQueries({ queryKey: ["video", videoId] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Voice update failed"),
  });

  const selectedScene =
    video?.scenes.find((s) => s.id === selectedSceneId) ??
    video?.scenes[0] ??
    null;

  const sceneStats = useMemo(() => {
    const scenes = video?.scenes ?? [];
    const withImage = scenes.filter((s) => s.imageAssetId).length;
    const withAudio = scenes.filter((s) => s.audioAssetId).length;
    return { total: scenes.length, withImage, withAudio };
  }, [video?.scenes]);

  async function run(label: string, fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      setMessage(`${label} queued — tracking live job status below.`);
      void qc.invalidateQueries({ queryKey: ["video", videoId] });
      void qc.invalidateQueries({ queryKey: ["video-jobs", videoId] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : `${label} failed`);
    }
  }

  const saveProduct = useMutation({
    mutationFn: () =>
      videosApi.updateVideo(video!.id, {
        productName: productName.trim() || null,
        productSummary,
      }),
    onSuccess: () => {
      setProductConfirmed(true);
      setMessage("Product information saved.");
      void qc.invalidateQueries({ queryKey: ["video", videoId] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Save failed"),
  });

  const failedJobs =
    jobsQuery.data?.items.filter((j) => j.status === "FAILED") ?? [];

  if (videoQuery.isLoading || !video) {
    return <p className="text-ink-soft">Loading video project…</p>;
  }

  const isBlank =
    (video.extractionNotes ?? "").includes("Blank video") ||
    video.productUrl === "https://example.com/blank-video";

  return (
    <div className="grid gap-4" data-testid="video-editor">
      <PageHeader
        eyebrow="Editor"
        title={video.title}
        titleAs="h2"
        description={`Status: ${video.status} · ${video.scenes.length} scenes`}
        actions={
          <Link to="/app/videos">
            <Button variant="ghost">Back to Videos</Button>
          </Link>
        }
      />

      <Card
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
        data-testid="editor-voice-picker"
      >
        <div className="grid gap-2">
          <Select
            label="Narration voice for this video"
            value={voiceProfile?.id ?? ""}
            options={
              readyVoices.length
                ? readyVoices.map((v) => ({
                    value: v.id,
                    label: `${v.name}${v.id === voiceProfile?.id ? " (current)" : ""}`,
                  }))
                : [{ value: "", label: "No READY personal voices" }]
            }
            disabled={!readyVoices.length || voiceChangeMutation.isPending}
            onChange={(e) => {
              const next = e.target.value;
              if (!next || next === video.voiceProfileId) return;
              setError(null);
              voiceChangeMutation.mutate(next);
            }}
            data-testid="editor-voice-select"
          />
          <p
            className={cn(
              "flex items-center gap-2 text-sm font-medium",
              personalVoiceOk ? "text-ok" : "text-danger",
            )}
            data-testid="editor-voice-status"
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-2 w-2 rounded-full",
                personalVoiceOk ? "bg-ok" : "bg-danger",
              )}
            />
            {personalVoiceOk
              ? `Using: ${voiceProfile?.name} (READY)`
              : "Personal voice missing or not READY — narration is blocked."}
          </p>
          <p className="text-xs text-ink-soft">
            Pick your original voice or an edited voice saved from Voice Studio.
            After switching, re-generate audio before rendering.
          </p>
        </div>
        <Link to="/app/voice">
          <Button variant="secondary">Manage voices</Button>
        </Link>
      </Card>

      {error ? (
        <Alert tone="error" data-testid="editor-error">
          {error}
        </Alert>
      ) : null}
      {message ? <Alert tone="success">{message}</Alert> : null}
      {video.extractionNotes &&
      (video.extractionNotes.includes("Blank video") ||
        video.extractionNotes.includes("Could not extract")) ? (
        <Alert tone="info">{video.extractionNotes}</Alert>
      ) : null}
      {!personalVoiceOk ? (
        <Alert tone="error">
          Scene narration requires your READY personal custom voice.{" "}
          <Link className="underline" to="/app/voice">
            Open Voice Training
          </Link>
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 rounded-2xl border border-line/80 bg-surface/90 p-3 shadow-xs">
        {!isBlank ? (
          <Button
            onClick={() =>
              void run("Product analysis", () => videosApi.analyzeVideo(video.id))
            }
            data-testid="analyse-product"
          >
            Analyse product URL
          </Button>
        ) : null}
        <Button
          variant="secondary"
          disabled={
            !productSummary.trim() && !productName.trim() && !video.script
          }
          onClick={() =>
            void run("Script generation", () => videosApi.generateScript(video.id))
          }
          data-testid="generate-script"
          title={
            !productSummary.trim() && !productName.trim() && !video.script
              ? "Analyse the product URL first"
              : undefined
          }
        >
          Generate script / scenes
        </Button>
        <Button
          variant="secondary"
          disabled={!personalVoiceOk}
          onClick={() =>
            void run("Batch assets", () => videosApi.generateAll(video.id))
          }
          data-testid="generate-all"
        >
          Generate All
        </Button>
        <Button
          disabled={!personalVoiceOk}
          onClick={() => void run("Render", () => videosApi.renderVideo(video.id))}
          data-testid="render-video"
        >
          Render Video
        </Button>
        {video.renderAssetId ? (
          <a href={`/api/videos/${video.id}/download`}>
            <Button variant="secondary" data-testid="download-video">
              Download Video
            </Button>
          </a>
        ) : null}
      </div>

      <p className="text-xs text-ink-soft" data-testid="asset-progress">
        Assets: {sceneStats.withImage}/{sceneStats.total} images ·{" "}
        {sceneStats.withAudio}/{sceneStats.total} audio
      </p>

      {!isBlank ? (
        <Card className="grid gap-3" data-testid="product-review">
          <h3 className="font-semibold text-ink">Product information review</h3>
          <p className="text-sm text-ink-soft">
            Step 1 is analyse URL. Confirm or edit the extracted details here,
            then click Generate script / scenes (needs a working OpenAI quota).
          </p>
          <Input
            label="Product name"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            data-testid="product-name"
          />
          <label className="grid gap-1.5 text-sm font-medium text-ink-soft">
            Product summary
            <textarea
              className={cn(FIELD_CLASS, "min-h-32")}
              value={productSummary}
              onChange={(e) => setProductSummary(e.target.value)}
              data-testid="product-summary"
            />
          </label>
          <Button
            variant="secondary"
            loading={saveProduct.isPending}
            onClick={() => saveProduct.mutate()}
            data-testid="save-product-info"
          >
            Save product information
          </Button>
          {productConfirmed ? (
            <p className="text-xs font-medium text-ok">Product information saved.</p>
          ) : null}
        </Card>
      ) : null}

      <Card className="grid gap-3">
        <h3 className="font-semibold text-ink">Script</h3>
        <textarea
          className={cn(FIELD_CLASS, "min-h-40")}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          data-testid="script-editor"
        />
        <Button
          variant="secondary"
          onClick={() =>
            void videosApi.updateVideo(video.id, { script }).then(() => {
              setMessage("Script saved.");
              void qc.invalidateQueries({ queryKey: ["video", videoId] });
            })
          }
        >
          Save script
        </Button>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="grid gap-2">
          <h3 className="font-semibold text-ink">Scenes</h3>
          {video.scenes.map((scene) => (
            <button
              key={scene.id}
              type="button"
              className={cn(
                "rounded-xl border px-3 py-2 text-left text-sm transition",
                selectedScene?.id === scene.id
                  ? "border-accent/30 bg-accent-soft text-accent-strong"
                  : "border-transparent hover:bg-mist",
              )}
              onClick={() => setSelectedSceneId(scene.id)}
              data-testid={`scene-nav-${scene.id}`}
            >
              <p className="font-medium">
                {scene.order + 1}. {scene.title}
              </p>
              <p className="text-xs text-ink-soft">
                img {scene.imageAssetId ? "✓" : "…"} · audio{" "}
                {scene.audioAssetId ? "✓" : "…"}
              </p>
            </button>
          ))}
        </Card>

        <Card className="grid gap-3">
          {!selectedScene ? (
            <p className="text-sm text-ink-soft">Select a scene.</p>
          ) : (
            <>
              <Input
                label="Scene title"
                value={selectedScene.title}
                onChange={(e) =>
                  void videosApi
                    .updateScene(video.id, selectedScene.id, {
                      title: e.target.value,
                    })
                    .then(() =>
                      qc.invalidateQueries({ queryKey: ["video", videoId] }),
                    )
                }
              />
              <label className="grid gap-1.5 text-sm font-medium text-ink-soft">
                Narration
                <textarea
                  className={cn(FIELD_CLASS, "min-h-28")}
                  value={selectedScene.narrationText}
                  onChange={(e) =>
                    void videosApi
                      .updateScene(video.id, selectedScene.id, {
                        narrationText: e.target.value,
                      })
                      .then(() =>
                        qc.invalidateQueries({ queryKey: ["video", videoId] }),
                      )
                  }
                  data-testid="scene-narration"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-ink-soft">
                Image prompt
                <textarea
                  className={cn(FIELD_CLASS, "min-h-20")}
                  value={selectedScene.imagePrompt}
                  onChange={(e) =>
                    void videosApi
                      .updateScene(video.id, selectedScene.id, {
                        imagePrompt: e.target.value,
                      })
                      .then(() =>
                        qc.invalidateQueries({ queryKey: ["video", videoId] }),
                      )
                  }
                  data-testid="scene-image-prompt"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() =>
                    void run("Scene image", () =>
                      videosApi.generateSceneImage(video.id, selectedScene.id),
                    )
                  }
                  data-testid="generate-scene-ai"
                >
                  Generate with AI (image)
                </Button>
                <Button
                  variant="secondary"
                  disabled={!personalVoiceOk}
                  onClick={() =>
                    void run("Scene audio", () =>
                      videosApi.generateSceneAudio(video.id, selectedScene.id),
                    )
                  }
                  data-testid="generate-scene-audio"
                >
                  Generate narration
                </Button>
              </div>
              {selectedScene.imageAssetId ? (
                <img
                  src={`/api/uploads/${selectedScene.imageAssetId}`}
                  alt=""
                  className="max-h-48 rounded-xl border border-line object-cover"
                />
              ) : null}
              {selectedScene.audioAssetId ? (
                <audio
                  controls
                  src={`/api/uploads/${selectedScene.audioAssetId}`}
                />
              ) : null}
            </>
          )}
        </Card>
      </div>

      {video.renderAssetId ? (
        <Card data-testid="render-preview">
          <h3 className="font-semibold text-ink">Rendered video</h3>
          <video
            className="mt-3 w-full rounded-xl"
            controls
            src={`/api/videos/${video.id}/download`}
          />
        </Card>
      ) : null}

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-ink">Jobs</h3>
          {failedJobs.length > 0 ? (
            <Button
              variant="secondary"
              disabled={!personalVoiceOk}
              onClick={() =>
                void run("Retry batch assets", () =>
                  videosApi.generateAll(video.id),
                )
              }
            >
              Retry failed assets
            </Button>
          ) : null}
        </div>
        <div className="grid gap-2 text-sm" data-testid="video-jobs">
          {jobsQuery.data?.items.length === 0 ? (
            <p className="text-ink-soft">No jobs yet.</p>
          ) : null}
          {jobsQuery.data?.items.map((job) => (
            <div
              key={job.id}
              className={cn(
                "flex items-center justify-between rounded-xl border px-3 py-2",
                job.status === "FAILED"
                  ? "border-danger/30 bg-danger-soft/60 text-danger"
                  : job.status === "SUCCEEDED"
                    ? "border-ok/20 bg-ok-soft/40"
                    : "border-line bg-surface",
              )}
              data-testid={`job-${job.type}-${job.status}`}
            >
              <span>
                {job.type} · {job.status}
                {job.errorMessage ? ` · ${job.errorMessage}` : ""}
              </span>
              <span className="tabular-nums text-ink-soft">{job.progress}%</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** @deprecated use VideoEditorPage — kept for old imports */
export { VideoEditorPage as VideoStudioEditorPage };
