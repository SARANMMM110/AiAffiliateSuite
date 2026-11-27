import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import type { ThumbnailElement } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/studio/empty-state";
import { LoadingBlock } from "@/components/studio/loading-block";
import { PageHeader } from "@/components/studio/page-header";
import { Pagination } from "@/components/studio/pagination";
import { StatusBadge } from "@/components/studio/status-badge";
import {
  MAX_ELEMENTS,
  addBackgroundImage,
  createElement,
} from "@/components/thumbnails/design-utils";
import { ThumbnailPreview } from "@/components/thumbnails/thumbnail-preview";
import {
  downloadBlob,
  safeFilename,
} from "@/components/thumbnails/thumbnail-export";
import { errMessage, formatDate, labelize, nullIfBlank } from "@/lib/format";
import { resolveApiUrl } from "@/services/api";
import * as thumbnailsApi from "@/services/thumbnails";
import type { ThumbnailSummary } from "@/services/thumbnails";
import { uploadFile } from "@/services/uploads";

export function ThumbnailStudioPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);

  const list = useQuery({
    queryKey: ["thumbnails", "list", { page }],
    queryFn: () =>
      thumbnailsApi.listThumbnails({
        sort: "updatedAt",
        order: "desc",
        page,
        pageSize: 12,
      }),
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ["thumbnails", "list"] });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => thumbnailsApi.duplicateThumbnail(id),
    onSuccess: refresh,
    onError: (e) => setError(errMessage(e, "Could not duplicate thumbnail")),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => thumbnailsApi.deleteThumbnail(id),
    onSuccess: refresh,
    onError: (e) => setError(errMessage(e, "Could not delete thumbnail")),
  });

  const items = list.data?.items ?? [];

  const askDelete = (t: ThumbnailSummary) => {
    if (confirm(`Delete "${t.name}"? This cannot be undone.`)) deleteMutation.mutate(t.id);
  };

  return (
    <div className="grid gap-6" data-testid="thumbnail-studio">
      <PageHeader
        eyebrow="Thumbnails"
        title="Thumbnail Studio"
        titleAs="h2"
        description="Create thumbnail images from a title, concept, reference, or prompt."
        actions={
          <Button
            data-testid="thumbnail-create"
            onClick={() => setCreating((v) => !v)}
            variant={creating ? "secondary" : "primary"}
          >
            {creating ? "Close" : "New thumbnail"}
          </Button>
        }
      />

      {error ? <Alert tone="error">{error}</Alert> : null}

      {creating ? (
        <CreatePanel
          onCreated={(id) => {
            refresh();
            navigate(`/app/thumbnails/${id}`);
          }}
          onError={setError}
        />
      ) : null}

      {list.isLoading ? <LoadingBlock label="Loading thumbnails…" rows={2} /> : null}
      {list.isError ? (
        <Alert tone="error">{errMessage(list.error, "Could not load thumbnails")}</Alert>
      ) : null}

      {list.data && items.length === 0 ? (
        <EmptyState
          data-testid="thumbnail-empty"
          title="No thumbnails yet"
          description="Add a title, concept, reference image, or prompt — then generate."
          action={
            <Button data-testid="thumbnail-empty-create" onClick={() => setCreating(true)}>
              Create your first thumbnail
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" data-testid="thumbnail-grid">
        {items.map((t) => (
          <Card key={t.id} className="grid gap-3 p-4" data-testid="thumbnail-card">
            <Link to={`/app/thumbnails/${t.id}`}>
              <ThumbnailPreview thumbnail={t} className="h-44 w-full" />
            </Link>
            <div>
              <div className="flex items-center justify-between gap-2">
                <Link
                  to={`/app/thumbnails/${t.id}`}
                  className="truncate font-semibold hover:underline"
                >
                  {t.name}
                </Link>
                <StatusBadge status={t.status} />
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                {t.width}×{t.height} · {labelize(t.preset)} · {formatDate(t.updatedAt)}
              </p>
            </div>
            <RowActions
              thumbnail={t}
              onDuplicate={() => duplicateMutation.mutate(t.id)}
              onDelete={() => askDelete(t)}
            />
          </Card>
        ))}
      </div>

      {list.data ? (
        <Pagination
          page={list.data.page}
          totalPages={list.data.totalPages}
          total={list.data.total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}

function RowActions({
  thumbnail,
  onDuplicate,
  onDelete,
}: {
  thumbnail: ThumbnailSummary;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const imageUrl = thumbnail.previewUrl || thumbnail.exportUrl;

  async function downloadCover() {
    if (!imageUrl) {
      toast.error("This thumbnail has no image yet.", "Download");
      return;
    }
    setDownloading(true);
    try {
      const response = await fetch(resolveApiUrl(imageUrl), {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Could not download the thumbnail image.");
      }
      const blob = await response.blob();
      const ext =
        blob.type.includes("jpeg") || blob.type.includes("jpg")
          ? "jpg"
          : blob.type.includes("webp")
            ? "webp"
            : "png";
      downloadBlob(blob, safeFilename(thumbnail.name || "thumbnail", ext));
      toast.success("Thumbnail image downloaded.", "Download");
    } catch (e) {
      toast.error(errMessage(e, "Download failed"), "Download");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link to={`/app/thumbnails/${thumbnail.id}`}>
        <Button variant="secondary">Edit</Button>
      </Link>
      <Button
        variant="secondary"
        data-testid="thumbnail-row-download"
        disabled={!imageUrl || downloading}
        loading={downloading}
        onClick={() => void downloadCover()}
      >
        Download
      </Button>
      <Button variant="ghost" onClick={onDuplicate}>
        Duplicate
      </Button>
      <Button variant="danger" onClick={onDelete}>
        Delete
      </Button>
    </div>
  );
}

function CreatePanel({
  onCreated,
  onError,
}: {
  onCreated: (id: string) => void;
  onError: (message: string | null) => void;
}) {
  const [genWay, setGenWay] = useState<"details" | "prompt">("details");
  const [title, setTitle] = useState("");
  const [concept, setConcept] = useState("");
  const [prompt, setPrompt] = useState("");
  const [referenceAssetId, setReferenceAssetId] = useState<string | null>(null);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const referenceInput = useRef<HTMLInputElement>(null);

  const canCreate =
    genWay === "prompt"
      ? Boolean(prompt.trim())
      : Boolean(title.trim()) || Boolean(concept.trim()) || Boolean(referenceAssetId);

  const create = useMutation({
    mutationFn: async () => {
      const name =
        (genWay === "details" ? title.trim() : prompt.trim().slice(0, 80)) ||
        "Untitled Thumbnail";
      let thumb = await thumbnailsApi.createThumbnail({
        name,
        preset: "youtube",
      });

      const ai = await thumbnailsApi.generateThumbnailAi(
        thumb.id,
        genWay === "prompt"
          ? { mode: "background", prompt: nullIfBlank(prompt) ?? undefined }
          : {
              mode: "background",
              headline: nullIfBlank(title) ?? undefined,
              text: nullIfBlank(concept) ?? undefined,
              referenceAssetId: referenceAssetId ?? undefined,
            },
      );

      if (ai.mode !== "headlines" && ai.images[0]) {
        const { design: withBg } = addBackgroundImage(thumb.design, ai.images[0].url);
        let elements = withBg.elements;
        const headline = genWay === "details" ? title.trim() : "";
        if (headline && elements.length < MAX_ELEMENTS) {
          const el: ThumbnailElement = {
            ...createElement("text", withBg),
            text: headline,
          };
          elements = [...elements, el];
        }
        thumb = await thumbnailsApi.updateThumbnail(thumb.id, {
          name,
          design: { ...withBg, elements },
        });
      }

      return thumb;
    },
    onSuccess: (t) => onCreated(t.id),
    onError: (e) => onError(errMessage(e, "Could not create thumbnail")),
  });

  async function handleReferenceUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    onError(null);
    try {
      const asset = await uploadFile(file);
      setReferenceAssetId(asset.id);
      setReferencePreviewUrl(asset.url);
    } catch (e) {
      onError(errMessage(e, "Reference upload failed"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card
      className="grid gap-5 overflow-hidden border-0 bg-gradient-to-br from-surface via-surface to-mist/50 p-0 shadow-[var(--shadow-sm)]"
      data-testid="thumbnail-create-panel"
    >
      <div className="grid gap-1 border-b border-line/60 px-6 py-5">
        <h3 className="font-display text-2xl text-ink">New thumbnail</h3>
        <p className="text-sm text-ink-soft">
          Generate in two ways: from title, concept &amp; reference — or from a prompt / concept.
        </p>
      </div>

      <div className="grid gap-5 px-6 pb-6">
        <div
          className="flex gap-1 rounded-xl border border-line/80 bg-mist/60 p-1"
          role="tablist"
          aria-label="How to generate"
          data-testid="thumbnail-create-gen-way"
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
              data-testid={`thumbnail-create-gen-way-${id}`}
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
          <>
            <Input
              label="Title"
              data-testid="thumbnail-create-name"
              value={title}
              maxLength={120}
              placeholder="e.g. Standing Desk Review"
              onChange={(e) => setTitle(e.target.value)}
            />
            <Textarea
              label="Concept"
              rows={3}
              data-testid="thumbnail-create-context"
              value={concept}
              maxLength={500}
              placeholder="What the video is about — product, audience, angle"
              onChange={(e) => setConcept(e.target.value)}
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
                    data-testid="thumbnail-create-reference"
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
                    data-testid="thumbnail-create-reference-preview"
                  />
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <Textarea
            label="Prompt or concept"
            rows={5}
            data-testid="thumbnail-create-prompt"
            value={prompt}
            maxLength={2000}
            placeholder="Enter a prompt or concept for the thumbnail — subject, style, colors, mood"
            onChange={(e) => setPrompt(e.target.value)}
          />
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            data-testid="thumbnail-create-submit"
            disabled={!canCreate || create.isPending}
            loading={create.isPending}
            onClick={() => {
              onError(null);
              create.mutate();
            }}
          >
            Create &amp; generate
          </Button>
          <p className="text-xs text-ink-soft">
            {genWay === "prompt"
              ? "Creates from your prompt or concept only, then opens the editor."
              : "Creates from title, concept, and/or reference, then opens the editor."}
          </p>
        </div>
      </div>
    </Card>
  );
}
