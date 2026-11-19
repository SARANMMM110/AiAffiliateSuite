import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { ThumbnailElement } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/studio/status-badge";
import { ThumbnailEditorCanvas, type ZoomMode } from "@/components/thumbnails/thumbnail-canvas";
import {
  MAX_ELEMENTS,
  addBackgroundImage,
  createElement,
  duplicateElement,
  moveLayer,
  normalizeZ,
  setDesignBackground,
  toColorInput,
  type LayerMove,
} from "@/components/thumbnails/design-utils";
import {
  downloadBlob,
  renderDesignToBlob,
  safeFilename,
  type ExportFormat,
} from "@/components/thumbnails/thumbnail-export";
import { ThumbnailAiPanel } from "@/components/thumbnails/thumbnail-ai-panel";
import { ElementInspector, type ElementPatch } from "@/components/thumbnails/thumbnail-inspector";
import { useDesignHistory } from "@/components/thumbnails/use-design-history";
import { errMessage, formatDateTime, labelize } from "@/lib/format";
import { resolveApiUrl } from "@/services/api";
import * as thumbnailsApi from "@/services/thumbnails";
import type { ThumbnailDetail } from "@/services/thumbnails";
import { uploadFile } from "@/services/uploads";

export function ThumbnailEditorPage() {
  const { thumbnailId = "" } = useParams();
  const query = useQuery({
    queryKey: ["thumbnails", "detail", thumbnailId],
    queryFn: () => thumbnailsApi.getThumbnail(thumbnailId),
    enabled: Boolean(thumbnailId),
    // The editor owns local state; do not refetch over unsaved work.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  if (query.isLoading) {
    return <p className="text-sm text-ink-soft" data-testid="thumbnail-editor-loading">Loading thumbnail…</p>;
  }
  if (query.isError || !query.data) {
    return (
      <div className="grid gap-4" data-testid="thumbnail-editor-error">
        <Alert tone="error">{errMessage(query.error, "Thumbnail not found")}</Alert>
        <div>
          <Link to="/app/thumbnails">
            <Button variant="secondary">Back to Thumbnail Studio</Button>
          </Link>
        </div>
      </div>
    );
  }
  return <ThumbnailEditor key={query.data.id} initial={query.data} />;
}

function loadNaturalSize(url: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = resolveApiUrl(url);
  });
}

function ThumbnailEditor({ initial }: { initial: ThumbnailDetail }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const history = useDesignHistory(initial.design);
  const { design } = history;

  const [thumb, setThumb] = useState<ThumbnailDetail>(initial);
  const [name, setName] = useState(initial.name);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({ name: initial.name, design: initial.design }),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<ZoomMode>("fit");
  const [, setScale] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("png");

  const snapshot = useMemo(() => JSON.stringify({ name, design }), [name, design]);
  const dirty = snapshot !== savedSnapshot;
  const selected = design.elements.find((e) => e.id === selectedId) ?? null;

  /* ------------------------------ design edits ----------------------------- */

  const patchElement = useCallback(
    (id: string, patch: ElementPatch, key: string) => {
      history.commit(
        {
          ...design,
          elements: design.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        },
        key,
      );
    },
    [design, history],
  );

  const addElement = (kind: "text" | "rect" | "ellipse" | "image", src?: string, size?: { w: number; h: number } | null) => {
    if (design.elements.length >= MAX_ELEMENTS) {
      setError(`A design can have at most ${MAX_ELEMENTS} layers.`);
      return;
    }
    const el = createElement(kind, design, { src });
    if (kind === "image" && size) {
      const maxW = design.width * 0.6;
      const maxH = design.height * 0.6;
      const ratio = Math.min(maxW / size.w, maxH / size.h, 1);
      el.width = Math.max(16, Math.round(size.w * ratio));
      el.height = Math.max(16, Math.round(size.h * ratio));
      el.x = Math.round((design.width - el.width) / 2);
      el.y = Math.round((design.height - el.height) / 2);
    }
    history.commit({ ...design, elements: [...design.elements, el] });
    setSelectedId(el.id);
  };

  const deleteSelected = useCallback(() => {
    if (!selected || selected.type === "background") return;
    history.commit({
      ...design,
      elements: normalizeZ(design.elements.filter((e) => e.id !== selected.id)),
    });
    setSelectedId(null);
  }, [design, history, selected]);

  const duplicateSelected = useCallback(() => {
    if (!selected) return;
    const { elements, newId } = duplicateElement(design.elements, selected.id, design.width, design.height);
    if (!newId) return;
    history.commit({ ...design, elements });
    setSelectedId(newId);
  }, [design, history, selected]);

  const changeLayer = (id: string, move: LayerMove) => {
    history.commit({ ...design, elements: moveLayer(design.elements, id, move) });
  };

  const applyBackgroundColor = (color: string) => {
    history.commit(setDesignBackground(design, color), "design:background");
  };

  /** Upload a file and either add a new image layer or set an existing layer's source. */
  async function uploadImage(file: File, target: "new" | string) {
    setError(null);
    setUploading(true);
    try {
      const asset = await uploadFile(file);
      if (target === "new") {
        const size = await loadNaturalSize(asset.url);
        addElement("image", asset.url, size);
      } else {
        patchElement(target, { src: asset.url }, `${target}:src-upload`);
      }
    } catch (e) {
      setError(errMessage(e, "Upload failed"));
    } finally {
      setUploading(false);
    }
  }

  /* -------------------------------- keyboard ------------------------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        history.redo();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        deleteSelected();
      } else if (e.key.startsWith("Arrow") && selected && selected.type !== "background" && !selected.locked) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const x = Math.min(design.width - selected.width, Math.max(0, selected.x + dx));
        const y = Math.min(design.height - selected.height, Math.max(0, selected.y + dy));
        patchElement(selected.id, { x, y }, `${selected.id}:nudge`);
      } else if (e.key === "Escape") {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [design, history, selected, deleteSelected, duplicateSelected, patchElement]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  /* -------------------------------- mutations ------------------------------ */

  const syncThumb = (next: ThumbnailDetail) => {
    setThumb(next);
    qc.setQueryData(["thumbnails", "detail", next.id], next);
    void qc.invalidateQueries({ queryKey: ["thumbnails", "list"] });
  };

  const save = useMutation({
    mutationFn: async () => {
      const sent = { name: name.trim() || "Untitled Thumbnail", design };
      const next = await thumbnailsApi.updateThumbnail(thumb.id, sent);
      return { next, sentSnapshot: JSON.stringify({ name, design }) };
    },
    onSuccess: ({ next, sentSnapshot }) => {
      syncThumb(next);
      setSavedSnapshot(sentSnapshot);
      setNotice("Saved.");
    },
    onError: (e) => setError(errMessage(e, "Save failed")),
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      let current = thumb;
      if (dirty) {
        current = await thumbnailsApi.updateThumbnail(thumb.id, {
          name: name.trim() || "Untitled Thumbnail",
          design,
        });
        syncThumb(current);
        setSavedSnapshot(JSON.stringify({ name, design }));
      }
      const rendered = await renderDesignToBlob(design, format);
      const result = await thumbnailsApi.exportThumbnailFile(current.id, rendered.blob, {
        format: rendered.format,
        width: rendered.width,
        height: rendered.height,
      });
      downloadBlob(rendered.blob, safeFilename(name, format === "png" ? "png" : "jpg"));
      return { result, rendered };
    },
    onSuccess: ({ result, rendered }) => {
      syncThumb(result.thumbnail);
      setNotice(
        `Exported ${rendered.width}×${rendered.height} ${rendered.format.toUpperCase()} (${Math.round(
          rendered.blob.size / 1024,
        )} KB). Dimensions verified and download started.`,
      );
    },
    onError: (e) => setError(errMessage(e, "Export failed")),
  });

  const duplicate = useMutation({
    mutationFn: () => thumbnailsApi.duplicateThumbnail(thumb.id),
    onSuccess: (copy) => {
      void qc.invalidateQueries({ queryKey: ["thumbnails", "list"] });
      navigate(`/app/thumbnails/${copy.id}`);
    },
    onError: (e) => setError(errMessage(e, "Duplicate failed")),
  });

  const remove = useMutation({
    mutationFn: () => thumbnailsApi.deleteThumbnail(thumb.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["thumbnails", "list"] });
      navigate("/app/thumbnails");
    },
    onError: (e) => setError(errMessage(e, "Delete failed")),
  });

  const archive = useMutation({
    mutationFn: async () => {
      if (dirty) {
        await thumbnailsApi.updateThumbnail(thumb.id, { name: name.trim() || "Untitled Thumbnail", design });
        setSavedSnapshot(JSON.stringify({ name, design }));
      }
      return thumbnailsApi.updateThumbnail(thumb.id, {
        status: thumb.status === "ARCHIVED" ? "DRAFT" : "ARCHIVED",
      });
    },
    onSuccess: (next) => {
      syncThumb(next);
      setNotice(next.status === "ARCHIVED" ? "Archived." : "Restored to draft.");
    },
    onError: (e) => setError(errMessage(e, "Could not update status")),
  });

  const busy = save.isPending || exportMutation.isPending;

  const aiImages = useMemo(() => {
    const raw = (thumb.metadata as { aiImages?: unknown } | null)?.aiImages;
    return Array.isArray(raw)
      ? (raw.filter(
          (x): x is { assetId: string; url: string; mode?: string } =>
            Boolean(x) && typeof (x as { url?: unknown }).url === "string",
        ))
      : [];
  }, [thumb.metadata]);

  const bgColor = toColorInput(design.background, "#0f172a");

  const applyAiBackground = useCallback(
    (url: string, opts?: { addHeadline?: string }) => {
      const { design: next, id } = addBackgroundImage(design, url);
      let elements = next.elements;
      let selected = id;
      const headline = opts?.addHeadline?.trim();
      if (headline && !design.elements.some((e) => e.type === "text")) {
        if (elements.length < MAX_ELEMENTS) {
          const el: ThumbnailElement = { ...createElement("text", next), text: headline };
          elements = [...elements, el];
          selected = el.id;
        }
      }
      history.commit({ ...next, elements });
      setSelectedId(selected);
      setNotice("Image on canvas — edit text and colours below.");
    },
    [design, history],
  );

  const latestAiPreview = aiImages[0]?.url ?? thumb.exportUrl ?? null;

  return (
    <div className="grid gap-4" data-testid="thumbnail-editor">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-5">
        <div className="grid gap-2">
          <Link to="/app/thumbnails" className="text-sm font-medium text-ink-soft transition hover:text-accent hover:underline">
            ← Thumbnail Studio
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <input
              aria-label="Thumbnail name"
              data-testid="thumbnail-name"
              value={name}
              maxLength={160}
              onChange={(e) => setName(e.target.value)}
              className="min-w-64 rounded-xl border border-transparent bg-transparent px-2 py-1 font-display text-3xl text-ink outline-none hover:border-line focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent-soft"
            />
            <StatusBadge status={thumb.status} />
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : null}
          </div>
          <p className="px-2 text-xs text-ink-soft">
            {thumb.width}×{thumb.height} · {labelize(thumb.preset)} · updated {formatDateTime(thumb.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            data-testid="thumbnail-save"
            disabled={!dirty || busy}
            loading={save.isPending}
            onClick={() => {
              setError(null);
              setNotice(null);
              save.mutate();
            }}
          >
            Save
          </Button>
          <Button
            variant="secondary"
            loading={duplicate.isPending}
            onClick={() => duplicate.mutate()}
            disabled={dirty}
            title={dirty ? "Save first to duplicate your latest edits" : undefined}
          >
            Duplicate
          </Button>
          <Button variant="secondary" loading={archive.isPending} onClick={() => archive.mutate()}>
            {thumb.status === "ARCHIVED" ? "Restore" : "Archive"}
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            data-testid="thumbnail-delete"
            onClick={() => {
              if (confirm(`Delete "${thumb.name}"? This cannot be undone.`)) remove.mutate();
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Card
        className="grid gap-5 overflow-hidden border-0 bg-gradient-to-br from-surface via-surface to-mist/50 p-6 shadow-[var(--shadow-sm)]"
        data-testid="thumbnail-image-studio"
      >
        <ThumbnailAiPanel
          thumbnailId={thumb.id}
          thumbnailName={name}
          previousImages={aiImages}
          previewUrl={latestAiPreview}
          onNameChange={(next) => setName(next)}
          onGenerated={() => {
            void thumbnailsApi.getThumbnail(thumb.id).then((next) => {
              setThumb(next);
              qc.setQueryData(["thumbnails", "detail", next.id], next);
            });
          }}
          onUseAsBackground={(url, headline) =>
            applyAiBackground(url, { addHeadline: headline })
          }
          onAddAsLayer={(url) => addElement("image", url, { w: design.width, h: design.height })}
          onAddHeadline={(text) => {
            if (design.elements.length >= MAX_ELEMENTS) return;
            const el: ThumbnailElement = { ...createElement("text", design), text };
            history.commit({ ...design, elements: [...design.elements, el] });
            setSelectedId(el.id);
          }}
        />
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="font-display text-xl text-ink">Simple edits</h3>
              <p className="text-sm text-ink-soft">
                Change text and colours on the generated thumbnail. Drag text to reposition.
              </p>
            </div>
          </div>
          <Card tone="quiet" className="flex flex-wrap items-center gap-2 p-3" data-testid="thumbnail-toolbar">
            <Button variant="secondary" data-testid="add-text" onClick={() => addElement("text")}>
              + Text
            </Button>
            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-line-strong sm:block" />
            <Button
              variant="secondary"
              data-testid="undo"
              disabled={!history.canUndo}
              onClick={history.undo}
              aria-label="Undo"
            >
              Undo
            </Button>
            <Button
              variant="secondary"
              data-testid="redo"
              disabled={!history.canRedo}
              onClick={history.redo}
              aria-label="Redo"
            >
              Redo
            </Button>
            <Button
              variant={zoom === "fit" ? "primary" : "secondary"}
              data-testid="zoom-fit"
              onClick={() => setZoom("fit")}
            >
              Fit
            </Button>
          </Card>

          <ThumbnailEditorCanvas
            design={design}
            selectedId={selectedId}
            zoom={zoom}
            onSelect={setSelectedId}
            onTransientStart={history.transientStart}
            onTransientChange={history.transientChange}
            onTransientEnd={history.transientEnd}
            onScaleChange={setScale}
          />

          <Card className="grid gap-3 md:grid-cols-[auto_auto_1fr] md:items-end" data-testid="thumbnail-export">
            <Select
              label="Export format"
              data-testid="export-format"
              value={format}
              options={[
                { value: "png", label: "PNG (lossless)" },
                { value: "jpeg", label: "JPEG (smaller)" },
              ]}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            />
            <Button
              data-testid="export-button"
              loading={exportMutation.isPending}
              disabled={busy}
              onClick={() => {
                setError(null);
                setNotice(null);
                exportMutation.mutate();
              }}
            >
              Export &amp; download
            </Button>
            <p className="text-xs text-ink-soft">
              Renders the canvas at {design.width}×{design.height}px in your browser, uploads it
              to your library and downloads the file. Exporting marks the thumbnail as Completed.
            </p>
            {thumb.exportUrl ? (
              <div className="md:col-span-3" data-testid="latest-export">
                <p className="mb-2 text-xs font-medium text-ink-soft">
                  Latest export ({thumb.exportFormat?.toUpperCase()})
                </p>
                <img
                  src={resolveApiUrl(thumb.exportUrl)}
                  alt="Latest export"
                  className="max-h-32 rounded-xl border border-line"
                />
              </div>
            ) : null}
          </Card>
        </div>

        <aside className="grid content-start gap-3">
          <Card className="grid gap-4 p-4" data-testid="editor-tab-properties">
            {selected ? (
              <ElementInspector
                element={selected}
                canvasWidth={design.width}
                canvasHeight={design.height}
                uploading={uploading}
                onPatch={(patch, key) => {
                  if (selected.type === "background" && patch.fill) {
                    applyBackgroundColor(patch.fill);
                  } else {
                    patchElement(selected.id, patch, key);
                  }
                }}
                onLayer={(move) => changeLayer(selected.id, move)}
                onDuplicate={duplicateSelected}
                onDelete={deleteSelected}
                onUploadImage={(file) => void uploadImage(file, selected.id)}
              />
            ) : (
              <div className="grid gap-4" data-testid="canvas-settings">
                <p className="text-sm font-semibold text-ink">Colours</p>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium text-ink-soft">Background colour</span>
                  <input
                    type="color"
                    data-testid="canvas-bg-color"
                    value={bgColor}
                    onChange={(e) => applyBackgroundColor(e.target.value)}
                    className="h-10 w-full cursor-pointer rounded-xl border border-line bg-surface p-1"
                  />
                </label>
                <p className="text-xs text-ink-soft">
                  Click text on the canvas to edit wording and colour. Drag to move it.
                </p>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
