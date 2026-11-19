import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import type { ScriptStyle, VideoType } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/studio/page-header";
import { listReadyPersonalVoices } from "@/lib/personal-voice";
import { ApiClientError } from "@/services/api";
import * as videosApi from "@/services/videos";
import * as voicesApi from "@/services/voices";

const VIDEO_TYPES: Array<{ id: VideoType; label: string; hint: string }> = [
  { id: "SALES", label: "Sales Video", hint: "Direct-response product pitch." },
  {
    id: "PRODUCT_PROMOTION",
    label: "Affiliate Video",
    hint: "Honest product promotion for affiliates.",
  },
  {
    id: "EXPLAINER",
    label: "Webinar",
    hint: "Educational walkthrough / webinar-style narrative.",
  },
];

const SCRIPT_STYLES: Array<{ id: ScriptStyle; label: string; hint: string }> = [
  { id: "PROFESSIONAL", label: "Professional", hint: "Clear, controlled delivery." },
  {
    id: "CONVERSATIONAL",
    label: "Conversational",
    hint: "Natural, friendly speaking style.",
  },
  { id: "PERSUASIVE", label: "Persuasive", hint: "Benefit-led and compelling." },
  { id: "EASY", label: "Educational", hint: "Simple, easy-to-follow explanation." },
];

export function MakeNewVideoPage() {
  const navigate = useNavigate();
  const voices = useQuery({ queryKey: ["voices"], queryFn: voicesApi.listVoices });
  const readyVoices = useMemo(
    () => listReadyPersonalVoices(voices.data?.items ?? []),
    [voices.data?.items],
  );
  const [voiceProfileId, setVoiceProfileId] = useState("");

  const [title, setTitle] = useState("Untitled Video");
  const [productUrl, setProductUrl] = useState("");
  const [videoType, setVideoType] = useState<VideoType>("PRODUCT_PROMOTION");
  const [sceneCount, setSceneCount] = useState(10);
  const [scriptStyle, setScriptStyle] =
    useState<ScriptStyle>("CONVERSATIONAL");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!readyVoices.length) {
      setVoiceProfileId("");
      return;
    }
    setVoiceProfileId((prev) =>
      prev && readyVoices.some((v) => v.id === prev) ? prev : readyVoices[0]!.id,
    );
  }, [readyVoices]);

  const selectedVoice =
    readyVoices.find((v) => v.id === voiceProfileId) ?? readyVoices[0] ?? null;

  if (voices.isLoading) {
    return (
      <div className="mx-auto max-w-3xl py-16 text-sm text-ink-soft">
        Checking voice profiles…
      </div>
    );
  }

  if (readyVoices.length === 0) {
    return <Navigate to="/app/videos" replace />;
  }

  /** Step 1 only: create project + analyse URL, then open editor for script/scenes. */
  async function submitAnalyzeProject() {
    if (!selectedVoice) return;
    const url = productUrl.trim();
    if (!url) {
      setError("Paste a product or landing page URL first.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      setStatus("Creating video project…");
      const created = await videosApi.createVideo({
        title: title.trim() || "Untitled Video",
        productUrl: url,
        videoType,
        scriptStyle,
        aspectRatio: "LANDSCAPE_16_9",
        sceneCount,
        voiceProfileId: selectedVoice.id,
        blank: false,
      });
      const id = created.video.id;
      setStatus("Analysing product URL…");
      await videosApi.analyzeVideo(id);

      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const detail = await videosApi.getVideo(id);
        const v = detail.video as {
          status?: string;
          productName?: string | null;
          productSummary?: string | null;
          extractionNotes?: string | null;
        };
        const analyzed =
          v.status === "DRAFT" &&
          Boolean(
            (v.productName && v.productName.trim()) ||
              (v.productSummary && v.productSummary.trim()) ||
              (v.extractionNotes && v.extractionNotes.trim()),
          );
        if (analyzed) {
          navigate(`/app/videos/${id}`);
          return;
        }
        if (v.status === "FAILED") {
          throw new Error(
            "Product URL analysis failed. Open the project from Videos and try Analyse product URL again.",
          );
        }
      }
      // Analysis still running — open editor so jobs are visible.
      navigate(`/app/videos/${id}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Product analysis failed",
      );
    } finally {
      setBusy(false);
      setStatus(null);
    }
  }

  async function submitBlank() {
    if (!selectedVoice) return;
    setError(null);
    setBusy(true);
    setStatus("Creating blank video with 5 empty scenes…");
    try {
      const created = await videosApi.createVideo({
        title: title.trim() || "Blank video",
        videoType,
        scriptStyle,
        aspectRatio: "LANDSCAPE_16_9",
        sceneCount: 5,
        voiceProfileId: selectedVoice.id,
        blank: true,
      });
      navigate(`/app/videos/${created.video.id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Create failed");
    } finally {
      setBusy(false);
      setStatus(null);
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6" data-testid="make-new-video">
      <div className="grid gap-3">
        <PageHeader
          eyebrow="Video Studio"
          title="Make New Video"
          description="Paste a product URL to analyse it first. Script and scene generation happen next in the editor."
        />
        {selectedVoice ? (
          <div className="grid gap-2 sm:max-w-md" data-testid="make-video-voice">
            <Select
              label="Narration voice"
              value={selectedVoice.id}
              options={readyVoices.map((v) => ({
                value: v.id,
                label: `${v.name} (READY)`,
              }))}
              onChange={(e) => setVoiceProfileId(e.target.value)}
              data-testid="make-video-voice-select"
            />
            <p className="text-xs text-ink-soft">
              Choose your original voice or an edited voice you saved from Voice
              Studio controls.
            </p>
          </div>
        ) : null}
      </div>

      {error ? (
        <Alert tone="error" data-testid="make-video-error">
          {error}
        </Alert>
      ) : null}
      {status && busy ? <Alert tone="info">{status}</Alert> : null}

      <Card className="grid gap-6" data-testid="product-url-card">
        <div>
          <h2 className="text-lg font-semibold text-ink">Product URL</h2>
          <p className="text-sm text-ink-soft">
            Paste the URL of the product or landing page you want to promote. We
            analyse the link first, then open the editor so you can generate the
            script and scenes.
          </p>
        </div>
        <Input
          label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          data-testid="video-title"
        />
        <Input
          label="Product URL"
          value={productUrl}
          onChange={(e) => setProductUrl(e.target.value)}
          placeholder="https://example.com/product"
          data-testid="product-url"
        />

        <fieldset>
          <legend className="text-sm font-medium text-ink-soft">Video Type</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {VIDEO_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`rounded-xl border p-3 text-left text-sm transition ${
                  videoType === t.id
                    ? "border-accent bg-accent-soft"
                    : "border-line bg-surface hover:bg-mist/60"
                }`}
                onClick={() => setVideoType(t.id)}
                data-testid={`video-type-${t.id}`}
              >
                <div className="font-medium">{t.label}</div>
                <div className="text-xs text-ink-soft">{t.hint}</div>
              </button>
            ))}
          </div>
        </fieldset>

        <label className="grid gap-1 text-sm">
          <span className="font-medium text-ink-soft">Number of Scenes</span>
          <select
            className="rounded-xl border border-line p-2"
            value={sceneCount}
            onChange={(e) => setSceneCount(Number(e.target.value))}
            data-testid="scene-count"
          >
            {Array.from({ length: 10 }, (_, i) => i + 3).map((n) => (
              <option key={n} value={n}>
                {n} scenes
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className="text-sm font-medium text-ink-soft">Script Style</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {SCRIPT_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`rounded-xl border p-3 text-left text-sm transition ${
                  scriptStyle === s.id
                    ? "border-accent bg-accent-soft"
                    : "border-line bg-surface hover:bg-mist/60"
                }`}
                onClick={() => setScriptStyle(s.id)}
                data-testid={`script-style-${s.id}`}
              >
                <div className="font-medium">{s.label}</div>
                <div className="text-xs text-ink-soft">{s.hint}</div>
              </button>
            ))}
          </div>
        </fieldset>

        <Button
          loading={busy}
          disabled={busy || !productUrl.trim()}
          onClick={() => void submitAnalyzeProject()}
          data-testid="generate-script-create"
        >
          {busy ? "Analysing…" : "Analyse product URL"}
        </Button>
        <p className="text-xs text-ink-soft">
          Step 1: analyse the link. Step 2 (in the editor): Generate script →
          scenes.
        </p>
      </Card>

      <Card tone="quiet" className="grid gap-4" data-testid="blank-video-card">
        <h2 className="text-lg font-semibold text-ink">Blank Video</h2>
        <p className="text-sm text-ink-soft">
          Start from scratch with 5 empty scenes — no AI script generation.
        </p>
        <Button
          variant="secondary"
          loading={busy}
          disabled={busy}
          onClick={() => void submitBlank()}
          data-testid="make-blank-video"
        >
          Make Blank Video
        </Button>
      </Card>

      <Link to="/app/videos">
        <Button variant="ghost">Back to Videos</Button>
      </Link>
    </div>
  );
}
