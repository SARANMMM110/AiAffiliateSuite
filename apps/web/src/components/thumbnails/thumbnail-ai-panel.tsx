import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCredits } from "@/hooks/use-credits";
import { errMessage, nullIfBlank } from "@/lib/format";
import { resolveApiUrl } from "@/services/api";
import * as thumbnailsApi from "@/services/thumbnails";
import type { ThumbnailAiResult } from "@/services/thumbnails";
import { uploadFile } from "@/services/uploads";

type GenWay = "details" | "prompt";

type StoredImage = { assetId: string; url: string; mode?: string };

export function ThumbnailAiPanel({
  thumbnailId,
  thumbnailName,
  previousImages,
  previewUrl,
  downloading,
  onDownloadPreview,
  onUseAsBackground,
  onAddAsLayer,
  onAddHeadline,
  onNameChange,
  onGenerated,
}: {
  thumbnailId: string;
  thumbnailName: string;
  previousImages: StoredImage[];
  previewUrl?: string | null;
  downloading?: boolean;
  onDownloadPreview?: (url: string | null) => void;
  onUseAsBackground: (url: string, headline?: string) => void;
  onAddAsLayer: (url: string) => void;
  onAddHeadline: (text: string) => void;
  onNameChange?: (name: string) => void;
  onGenerated?: () => void;
}) {
  const qc = useQueryClient();
  const credits = useCredits();
  const [genWay, setGenWay] = useState<GenWay>("details");
  const [headline, setHeadline] = useState(thumbnailName);
  const [topic, setTopic] = useState("");
  const [prompt, setPrompt] = useState("");
  const [referenceAssetId, setReferenceAssetId] = useState<string | null>(null);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ThumbnailAiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const referenceInput = useRef<HTMLInputElement>(null);

  const canGenerate =
    genWay === "prompt"
      ? Boolean(prompt.trim())
      : Boolean(headline.trim()) || Boolean(topic.trim()) || Boolean(referenceAssetId);

  const generate = useMutation({
    mutationFn: () =>
      thumbnailsApi.generateThumbnailAi(
        thumbnailId,
        genWay === "prompt"
          ? {
              mode: "background",
              prompt: nullIfBlank(prompt) ?? undefined,
            }
          : {
              mode: "background",
              headline: nullIfBlank(headline) ?? undefined,
              text: nullIfBlank(topic) ?? undefined,
              referenceAssetId: referenceAssetId ?? undefined,
            },
      ),
    onSuccess: (data) => {
      setResult(data);
      setError(null);
      void qc.invalidateQueries({ queryKey: ["credits"] });
      void qc.invalidateQueries({ queryKey: ["thumbnails", "detail", thumbnailId] });
      onGenerated?.();

      if (data.mode === "headlines") {
        setNotice(`Generated ${data.headlines.length} headline idea(s). Add any to the canvas.`);
        return;
      }

      const first = data.images[0];
      const usedPlaceholder =
        Boolean(data.placeholder) || Boolean(first && "placeholder" in first && first.placeholder);
      if (first) {
        const textForLayer =
          genWay === "details" ? headline.trim() || undefined : undefined;
        onUseAsBackground(first.url, textForLayer);
        setNotice(
          usedPlaceholder
            ? "OpenAI rate limit — a temporary placeholder was used (not a real AI thumbnail). Wait a few minutes and generate again for high-quality results."
            : "High-quality thumbnail applied — edit text and colours on the canvas below.",
        );
      }
    },
    onError: (e) => {
      setResult(null);
      setNotice(null);
      setError(errMessage(e, "AI generation failed"));
      void qc.invalidateQueries({ queryKey: ["credits"] });
    },
  });

  async function handleReferenceUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const asset = await uploadFile(file);
      setReferenceAssetId(asset.id);
      setReferencePreviewUrl(asset.url);
    } catch (e) {
      setError(errMessage(e, "Reference upload failed"));
    } finally {
      setUploading(false);
    }
  }

  const displayPreview =
    result && result.mode !== "headlines" && result.images[0]
      ? result.images[0].url
      : previewUrl ?? null;

  return (
    <div className="grid gap-5" data-testid="thumbnail-ai-panel">
      <div className="grid gap-1">
        <h3 className="font-display text-2xl text-ink">Create thumbnail image</h3>
        <p className="text-sm text-ink-soft">
          Generate in two ways: from title, concept &amp; reference — or from a prompt / concept.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-mist">
        <div className="relative aspect-video w-full">
          {displayPreview ? (
            <img
              src={resolveApiUrl(displayPreview)}
              alt=""
              className="h-full w-full object-cover"
              data-testid="thumbnail-ai-preview"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
              <p className="text-sm font-medium text-ink-soft">No image yet</p>
              <p className="text-xs text-ink-soft">Generated thumbnails appear here</p>
            </div>
          )}
          {displayPreview && onDownloadPreview ? (
            <div className="absolute bottom-3 right-3">
              <Button
                data-testid="thumbnail-preview-download"
                disabled={downloading}
                loading={downloading}
                onClick={() => onDownloadPreview(displayPreview)}
              >
                Download
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <div
        className="flex gap-1 rounded-xl border border-line/80 bg-mist/60 p-1"
        role="tablist"
        aria-label="How to generate"
        data-testid="thumbnail-gen-way"
      >
        {(
          [
            ["details", "Title, concept & reference"],
            ["prompt", "Prompt / concept"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={genWay === id}
            data-testid={`thumbnail-gen-way-${id}`}
            onClick={() => setGenWay(id)}
            className={
              genWay === id
                ? "flex-1 rounded-lg bg-surface px-3 py-2 text-sm font-medium text-ink shadow-xs"
                : "flex-1 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-surface/70 hover:text-ink"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {genWay === "details" ? (
        <div className="grid gap-4" data-testid="thumbnail-essentials">
          <Input
            label="Title"
            data-testid="ai-headline"
            value={headline}
            maxLength={120}
            placeholder="e.g. Standing Desk Review"
            onChange={(e) => {
              const next = e.target.value;
              setHeadline(next);
              onNameChange?.(next || thumbnailName);
            }}
          />
          <Textarea
            label="Concept"
            rows={3}
            data-testid="ai-topic"
            value={topic}
            maxLength={500}
            placeholder="What the video is about — product, audience, angle"
            onChange={(e) => setTopic(e.target.value)}
          />
          <div className="grid gap-3 rounded-2xl border border-dashed border-line bg-paper/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink">Reference image</p>
                <p className="text-xs text-ink-soft">
                  Optional. Match this image’s style for the thumbnail.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={referenceInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  data-testid="ai-reference-file"
                  onChange={(e) => {
                    void handleReferenceUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <Button
                  variant="secondary"
                  loading={uploading}
                  onClick={() => referenceInput.current?.click()}
                >
                  {referenceAssetId ? "Replace reference" : "Upload reference"}
                </Button>
                {referenceAssetId ? (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setReferenceAssetId(null);
                      setReferencePreviewUrl(null);
                    }}
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>
            {referencePreviewUrl ? (
              <div className="h-28 w-44 overflow-hidden rounded-xl border border-line bg-mist">
                <img
                  src={resolveApiUrl(referencePreviewUrl)}
                  alt=""
                  className="h-full w-full object-cover"
                  data-testid="ai-reference-preview"
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid gap-4" data-testid="thumbnail-prompt-way">
          <Textarea
            label="Prompt or concept"
            data-testid="ai-prompt"
            rows={5}
            maxLength={2000}
            value={prompt}
            placeholder="Enter a prompt or concept for the thumbnail — subject, style, colors, mood"
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          data-testid="ai-generate"
          disabled={!canGenerate || generate.isPending}
          loading={generate.isPending}
          onClick={() => {
            setError(null);
            setNotice(null);
            generate.mutate();
          }}
        >
          Generate image
        </Button>
        <p className="text-xs text-ink-soft">
          {genWay === "prompt"
            ? "Uses your prompt or concept only"
            : "Uses title, concept, and/or the reference image"}
          {credits.data ? ` · ${credits.data.balance} credits` : ""}.
        </p>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? (
        <Alert
          tone={
            /placeholder|rate limit/i.test(notice) ? "info" : "success"
          }
        >
          {notice}
        </Alert>
      ) : null}

      {result ? (
        <div className="grid gap-3" data-testid="ai-result">
          <p className="text-xs text-ink-soft">
            Credits used: {result.creditCost}
            {result.refunded > 0 ? ` · refunded: ${result.refunded}` : ""}
            {result.balance !== null ? ` · balance: ${result.balance}` : ""}
          </p>
          {result.mode === "headlines" ? (
            <ul className="grid gap-2">
              {result.headlines.map((h) => (
                <li
                  key={h}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm"
                >
                  <span>{h}</span>
                  <Button
                    variant="secondary"
                    data-testid="ai-add-headline"
                    onClick={() => onAddHeadline(h)}
                  >
                    Add text
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              {result.partial ? (
                <Alert tone="info">
                  Some images failed and were refunded. Showing the ones that succeeded.
                </Alert>
              ) : null}
              <ImageGrid
                images={result.images}
                onUseAsBackground={onUseAsBackground}
                onAddAsLayer={onAddAsLayer}
              />
            </>
          )}
        </div>
      ) : null}

      {previousImages.length > 0 ? (
        <div className="grid gap-2" data-testid="ai-previous">
          <p className="text-sm font-medium text-ink-soft">Earlier AI images</p>
          <ImageGrid
            images={previousImages.slice(0, 6)}
            onUseAsBackground={onUseAsBackground}
            onAddAsLayer={onAddAsLayer}
          />
        </div>
      ) : null}
    </div>
  );
}

function ImageGrid({
  images,
  onUseAsBackground,
  onAddAsLayer,
}: {
  images: Array<{ url: string }>;
  onUseAsBackground: (url: string) => void;
  onAddAsLayer: (url: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {images.map((img) => (
        <div key={img.url} className="grid gap-2 rounded-xl border border-line bg-white p-2">
          <img
            src={resolveApiUrl(img.url)}
            alt="AI generated"
            className="w-full rounded-lg object-cover"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              data-testid="ai-use-background"
              onClick={() => onUseAsBackground(img.url)}
            >
              Use as background
            </Button>
            <Button variant="secondary" onClick={() => onAddAsLayer(img.url)}>
              Add as layer
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
