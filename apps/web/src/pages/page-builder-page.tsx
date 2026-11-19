import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  ArrowLeft,
  Download,
  Eye,
  Image as ImageIcon,
  LayoutTemplate,
  Redo2,
  Settings2,
  Sparkles,
  Type,
  Undo2,
  MousePointerClick,
  Timer,
  Star,
  Video,
  Gift,
  Mail,
  Code2,
  Monitor,
  Tablet,
  Smartphone,
  Space,
  Minus,
  Quote,
  LayoutGrid,
  CircleHelp,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { randomUUID } from "@/lib/id";
import type {
  PageDocument,
  PageElement,
  PageElementStyle,
  PageElementType,
  PageSettings,
} from "@aas/shared";
import { PageRenderer } from "@/components/pages/page-renderer";
import { WordpressPublishModal } from "@/components/pages/wordpress-publish-modal";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/services/api";
import * as pagesApi from "@/services/pages";
import { uploadFile } from "@/services/uploads";
import { cn } from "@/lib/utils";

const PALETTE_MIME = "application/x-aas-palette";
const ELEMENT_MIME = "text/element-id";

const FIELD_CLASS =
  "w-full min-w-0 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20";
const FIELD_LABEL_CLASS = "grid gap-1.5 text-xs font-medium text-ink-soft";

const PALETTE: Array<{
  type: PageElementType;
  label: string;
  hint: string;
  icon: typeof Type;
}> = [
  { type: "image", label: "Image", hint: "Upload a photo.", icon: ImageIcon },
  { type: "text", label: "Text", hint: "Rich text block.", icon: Type },
  {
    type: "button",
    label: "Button",
    hint: "Clickable button.",
    icon: MousePointerClick,
  },
  {
    type: "countdown",
    label: "Countdown Timer",
    hint: "Live countdown.",
    icon: Timer,
  },
  {
    type: "rating",
    label: "Rating Box",
    hint: "Star rating rows.",
    icon: Star,
  },
  { type: "video", label: "Video", hint: "Embed your video.", icon: Video },
  {
    type: "bonus",
    label: "Bonus Image",
    hint: "Add a bonus image.",
    icon: Gift,
  },
  {
    type: "optin",
    label: "Opt-in Form",
    hint: "Embed a subscriber form.",
    icon: Mail,
  },
  {
    type: "html",
    label: "Custom HTML",
    hint: "Raw HTML block.",
    icon: Code2,
  },
  {
    type: "spacer",
    label: "Spacer",
    hint: "Vertical breathing room.",
    icon: Space,
  },
  {
    type: "divider",
    label: "Divider",
    hint: "Section separator line.",
    icon: Minus,
  },
  {
    type: "testimonial",
    label: "Testimonial",
    hint: "Quote with author.",
    icon: Quote,
  },
  {
    type: "features",
    label: "Features",
    hint: "Benefit grid cards.",
    icon: LayoutGrid,
  },
  {
    type: "faq",
    label: "FAQ",
    hint: "Expandable Q&A list.",
    icon: CircleHelp,
  },
  {
    type: "guarantee",
    label: "Guarantee",
    hint: "Risk-reversal block.",
    icon: ShieldCheck,
  },
];

type PreviewWidth = "desktop" | "tablet" | "mobile";
type RightPanel = "settings" | "advanced" | "element";

const PREVIEW_WIDTHS: Record<PreviewWidth, number> = {
  desktop: 960,
  tablet: 768,
  mobile: 390,
};

const BORDER_OPTIONS = [0, 1, 2, 3, 4, 6, 8, 12];
const RADIUS_OPTIONS = [0, 4, 8, 12, 16, 24, 32, 48];

function defaultElement(type: PageElementType, order: number): PageElement {
  const id = randomUUID();
  const base = { id, order, style: {} as const };
  switch (type) {
    case "image":
      return { ...base, type, props: { src: "", alt: "" } };
    case "button":
      return {
        ...base,
        type,
        props: {
          label: "Get Started",
          href: "#",
          openInNewTab: true,
          variant: "primary",
        },
      };
    case "countdown":
      return {
        ...base,
        type,
        props: {
          label: "Offer ends in",
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      };
    case "rating":
      return {
        ...base,
        type,
        props: {
          score: 4.8,
          max: 5,
          reviewCount: 0,
          label: "Customer rating",
        },
      };
    case "video":
      return { ...base, type, props: { src: "", poster: "" } };
    case "bonus":
      return {
        ...base,
        type,
        props: {
          title: "Bonus",
          description: "",
          imageSrc: "",
          valueLabel: "",
        },
      };
    case "optin":
      return {
        ...base,
        type,
        style: {
          textAlign: "center",
          padding: 20,
          borderRadius: 20,
          backgroundColor: "#e8efff",
        },
        props: {
          heading: "Join the list",
          buttonLabel: "Subscribe",
          placeholder: "you@example.com",
          successMessage: "Thanks!",
          formPublicKey: "",
          consentLabel: "I agree to receive marketing emails",
        },
      };
    case "html":
      return {
        ...base,
        type,
        props: { html: "<p>Custom <strong>HTML</strong> (sanitised)</p>" },
      };
    case "spacer":
      return { ...base, type, props: { height: 32 } };
    case "divider":
      return { ...base, type, props: { label: "" } };
    case "testimonial":
      return {
        ...base,
        type,
        props: {
          quote: "This offer exceeded my expectations.",
          author: "Alex M.",
          role: "Verified buyer",
          avatarSrc: "",
        },
      };
    case "features":
      return {
        ...base,
        type,
        props: {
          title: "What you get",
          items: [
            {
              title: "Fast results",
              description: "See value in the first session.",
            },
            {
              title: "Proven system",
              description: "Built from real campaigns.",
            },
            {
              title: "Done-for-you assets",
              description: "Copy, pages, and bonuses included.",
            },
          ],
        },
      };
    case "faq":
      return {
        ...base,
        type,
        props: {
          title: "Frequently asked questions",
          items: [
            {
              question: "How quickly will I get access?",
              answer:
                "Instantly after checkout — check your email for the delivery link.",
            },
            {
              question: "Is there a guarantee?",
              answer:
                "Yes. If it is not a fit, contact support within the stated window.",
            },
          ],
        },
      };
    case "guarantee":
      return {
        ...base,
        type,
        props: {
          title: "30-day satisfaction guarantee",
          description:
            "Try it risk-free. If you are not satisfied, reach out and we will make it right.",
        },
      };
    default:
      return {
        ...base,
        type: "text",
        props: { content: "New text block", variant: "body" },
      };
  }
}

function reindex(elements: PageElement[]): PageElement[] {
  return elements.map((el, index) => ({ ...el, order: index }));
}

function snapshotOf(title: string, document: PageDocument) {
  return JSON.stringify({ title, document });
}

export function PageBuilderPage() {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [document, setDocument] = useState<PageDocument | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<PreviewWidth>("desktop");
  const [rightPanel, setRightPanel] = useState<RightPanel>("settings");
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const dragKindRef = useRef<"palette" | "element" | null>(null);
  const baselineRef = useRef<string>("");
  const historyRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const applyingHistory = useRef(false);
  const [historyTick, setHistoryTick] = useState(0);

  const pageQuery = useQuery({
    queryKey: ["page", pageId],
    queryFn: () => pagesApi.getPage(pageId!),
    enabled: Boolean(pageId),
  });

  useEffect(() => {
    if (pageQuery.data?.page) {
      setTitle(pageQuery.data.page.title);
      setDocument(pageQuery.data.page.document);
      const snap = snapshotOf(
        pageQuery.data.page.title,
        pageQuery.data.page.document,
      );
      baselineRef.current = snap;
      historyRef.current = [snap];
      futureRef.current = [];
      setDirty(false);
      setError(null);
    }
  }, [pageQuery.data]);

  useEffect(() => {
    if (!document) return;
    const next = snapshotOf(title, document);
    setDirty(next !== baselineRef.current);
    if (applyingHistory.current) {
      applyingHistory.current = false;
      return;
    }
    const last = historyRef.current[historyRef.current.length - 1];
    if (last === next) return;
    historyRef.current = [...historyRef.current.slice(-49), next];
    futureRef.current = [];
    setHistoryTick((n) => n + 1);
  }, [title, document]);

  // Autosave drafts every 20s when dirty.
  useEffect(() => {
    if (!dirty || !pageId || !document) return;
    const timer = window.setTimeout(() => {
      saveMutation.mutate(undefined);
    }, 20_000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, title, document, pageId]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if (
        e.key.toLowerCase() === "y" ||
        (e.key.toLowerCase() === "z" && e.shiftKey)
      ) {
        e.preventDefault();
        redo();
      }
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveMutation.mutate(undefined);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, document]);

  const selected = useMemo(
    () => document?.elements.find((el) => el.id === selectedId) ?? null,
    [document, selectedId],
  );

  const saveMutation = useMutation({
    mutationFn: async (status?: "DRAFT" | "PUBLISHED") => {
      if (!pageId || !document) throw new Error("Missing page");
      return pagesApi.updatePage(pageId, {
        title,
        document,
        ...(status ? { status } : {}),
      });
    },
    onSuccess: (data) => {
      setMessage(statusMessage(data.page.status));
      setError(null);
      baselineRef.current = snapshotOf(data.page.title, data.page.document);
      setTitle(data.page.title);
      setDocument(data.page.document);
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["pages"] });
      void qc.invalidateQueries({ queryKey: ["page", pageId] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Save failed"),
  });

  function applySnapshot(raw: string) {
    const parsed = JSON.parse(raw) as {
      title: string;
      document: PageDocument;
    };
    applyingHistory.current = true;
    setTitle(parsed.title);
    setDocument(parsed.document);
  }

  function undo() {
    if (historyRef.current.length < 2) return;
    const current = historyRef.current.pop()!;
    futureRef.current.push(current);
    const prev = historyRef.current[historyRef.current.length - 1]!;
    applySnapshot(prev);
    setHistoryTick((n) => n + 1);
  }

  function redo() {
    const next = futureRef.current.pop();
    if (!next) return;
    historyRef.current.push(next);
    applySnapshot(next);
    setHistoryTick((n) => n + 1);
  }

  const canUndo = historyTick >= 0 && historyRef.current.length >= 2;
  const canRedo = historyTick >= 0 && futureRef.current.length >= 1;

  if (pageQuery.isError) {
    return (
      <Alert tone="error">
        {pageQuery.error instanceof ApiClientError
          ? pageQuery.error.message
          : "Unable to load this page."}
      </Alert>
    );
  }

  if (pageQuery.isLoading || !document) {
    return <p className="text-ink-soft">Loading builder…</p>;
  }

  function markDocument(next: PageDocument) {
    setDocument(next);
  }

  function updateSettings(patch: Partial<PageSettings>) {
    setDocument((prev) =>
      prev
        ? { ...prev, settings: { ...prev.settings, ...patch } }
        : prev,
    );
  }

  function updateSelected(patch: Partial<PageElement>) {
    setDocument((prev) => {
      if (!prev || !selectedId) return prev;
      return {
        ...prev,
        elements: prev.elements.map((el) =>
          el.id === selectedId ? ({ ...el, ...patch } as PageElement) : el,
        ),
      };
    });
  }

  function updateSelectedStyle(patch: Partial<PageElementStyle>) {
    if (!selected) return;
    updateSelected({
      style: { ...selected.style, ...patch },
    } as Partial<PageElement>);
  }

  function insertElement(type: PageElementType, atIndex?: number) {
    setDocument((prev) => {
      if (!prev) return prev;
      const sorted = [...prev.elements].sort((a, b) => a.order - b.order);
      const index =
        atIndex == null
          ? sorted.length
          : Math.max(0, Math.min(atIndex, sorted.length));
      const el = defaultElement(type, index);
      const next = [...sorted];
      next.splice(index, 0, el);
      setSelectedId(el.id);
      setRightPanel("element");
      return { ...prev, elements: reindex(next) };
    });
  }

  function reorderToIndex(fromId: string, toIndex: number) {
    setDocument((prev) => {
      if (!prev) return prev;
      const sorted = [...prev.elements].sort((a, b) => a.order - b.order);
      const from = sorted.findIndex((el) => el.id === fromId);
      if (from < 0) return prev;
      const next = [...sorted];
      const [item] = next.splice(from, 1);
      if (!item) return prev;
      const adjusted = from < toIndex ? toIndex - 1 : toIndex;
      next.splice(Math.max(0, Math.min(adjusted, next.length)), 0, item);
      return { ...prev, elements: reindex(next) };
    });
  }

  function onPaletteDragStart(e: DragEvent, type: PageElementType) {
    dragKindRef.current = "palette";
    e.dataTransfer.setData(PALETTE_MIME, type);
    e.dataTransfer.setData("text/plain", `palette:${type}`);
    e.dataTransfer.effectAllowed = "copy";
  }

  function clearDragState() {
    dragKindRef.current = null;
    setDropIndex(null);
  }

  function onCanvasDragOver(e: DragEvent) {
    if (!dragKindRef.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect =
      dragKindRef.current === "palette" ? "copy" : "move";
    if (!document || document.elements.length === 0) {
      setDropIndex(0);
    }
  }

  function onElementDragStart(e: DragEvent, id: string) {
    dragKindRef.current = "element";
    e.dataTransfer.setData(ELEMENT_MIME, id);
    e.dataTransfer.setData("text/plain", `element:${id}`);
    e.dataTransfer.effectAllowed = "move";
  }

  function onElementDragOver(e: DragEvent, index: number) {
    if (!dragKindRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const mid = rect.top + rect.height / 2;
    setDropIndex(e.clientY < mid ? index : index + 1);
  }

  function onCanvasDrop(e: DragEvent) {
    e.preventDefault();
    const at = dropIndex ?? document?.elements.length ?? 0;
    const paletteType =
      (e.dataTransfer.getData(PALETTE_MIME) as PageElementType) ||
      (e.dataTransfer.getData("text/plain").startsWith("palette:")
        ? (e.dataTransfer.getData("text/plain").slice(8) as PageElementType)
        : ("" as PageElementType));
    const elementId =
      e.dataTransfer.getData(ELEMENT_MIME) ||
      (e.dataTransfer.getData("text/plain").startsWith("element:")
        ? e.dataTransfer.getData("text/plain").slice(8)
        : "");
    clearDragState();
    if (paletteType) {
      insertElement(paletteType, at);
      return;
    }
    if (elementId) reorderToIndex(elementId, at);
  }

  function addElement(type: PageElementType) {
    insertElement(type);
  }

  const saveStateLabel = saveMutation.isPending
    ? "Saving…"
    : dirty
      ? "Unsaved changes"
      : "All changes saved";

  const previewMax = Math.min(
    PREVIEW_WIDTHS[preview],
    document.settings.containerMaxWidth,
  );

  const publicPath = pageQuery.data?.page.publicId
    ? `/p/${pageQuery.data.page.publicId}`
    : null;

  return (
    <div
      className="flex h-dvh w-full flex-col bg-paper text-ink"
      data-testid="page-builder"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-3 shadow-[var(--shadow-xs)] sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-ink-soft transition hover:bg-mist hover:text-ink"
            onClick={() => navigate("/app/pages")}
          >
            <ArrowLeft className="h-4 w-4" />
            Pages
          </button>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-testid="page-title"
            className="min-w-0 max-w-[14rem] truncate bg-transparent text-sm font-semibold text-ink outline-none sm:max-w-xs"
            aria-label="Page title"
          />
          <span
            className={cn(
              "hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium md:inline-flex",
              dirty
                ? "border-amber-300/60 bg-amber-50 text-amber-800"
                : "border-emerald-300/60 bg-emerald-50 text-emerald-800",
            )}
            data-testid="save-state"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                dirty ? "bg-amber-500" : "bg-emerald-500",
              )}
            />
            {saveStateLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <div className="mr-1 hidden items-center gap-1 rounded-xl border border-line bg-mist/60 p-0.5 lg:flex">
            {(
              [
                ["desktop", Monitor],
                ["tablet", Tablet],
                ["mobile", Smartphone],
              ] as const
            ).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                title={key}
                className={cn(
                  "rounded-lg p-1.5 transition",
                  preview === key
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:text-ink",
                )}
                onClick={() => setPreview(key)}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
          <button
            type="button"
            title="Undo"
            className="rounded-xl p-2 text-ink-muted transition hover:bg-mist hover:text-ink disabled:opacity-30"
            disabled={!canUndo}
            onClick={undo}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Redo"
            className="rounded-xl p-2 text-ink-muted transition hover:bg-mist hover:text-ink disabled:opacity-30"
            disabled={!canRedo}
            onClick={redo}
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm transition",
              rightPanel === "settings"
                ? "bg-accent-soft text-accent"
                : "text-ink-soft hover:bg-mist",
            )}
            onClick={() => {
              setSelectedId(null);
              setRightPanel("settings");
            }}
          >
            <Settings2 className="h-4 w-4" />
            <span className="hidden sm:inline">Page Settings</span>
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm transition",
              rightPanel === "advanced"
                ? "bg-accent-soft text-accent"
                : "text-ink-soft hover:bg-mist",
            )}
            data-testid="open-advanced"
            onClick={() => {
              setSelectedId(null);
              setRightPanel("advanced");
            }}
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">Advanced</span>
          </button>
          {publicPath ? (
            <a
              href={publicPath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-ink-soft transition hover:bg-mist"
            >
              <Eye className="h-4 w-4" />
              <span className="hidden sm:inline">View</span>
            </a>
          ) : null}
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-ink-soft transition hover:bg-mist"
            onClick={() =>
              void pagesApi.downloadPageExport(
                pageId!,
                pageQuery.data?.page.publicId ?? "page",
              )
            }
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download</span>
          </button>
          <Button
            size="sm"
            variant="secondary"
            loading={saveMutation.isPending}
            data-testid="save-draft"
            onClick={() => {
              setError(null);
              setMessage(null);
              saveMutation.mutate(undefined);
            }}
          >
            Save
          </Button>
          <Button
            size="sm"
            loading={saveMutation.isPending}
            data-testid="publish-page"
            onClick={() => {
              setError(null);
              setMessage(null);
              // Persist latest edits, then open WordPress deploy.
              void (async () => {
                try {
                  await saveMutation.mutateAsync(undefined);
                } catch {
                  // Still allow publish UI if save fails; deploy will re-check.
                }
                setPublishOpen(true);
              })();
            }}
          >
            Publish
          </Button>
        </div>
      </header>

      <WordpressPublishModal
        open={publishOpen}
        pageId={pageId!}
        pageTitle={title || "Untitled Page"}
        initialSiteId={pageQuery.data?.page.wordpressSiteId}
        wordpressUrl={pageQuery.data?.page.wordpressUrl}
        onClose={() => setPublishOpen(false)}
        onPublished={(result) => {
          setPublishOpen(false);
          setMessage(
            result.status === "PUBLISHED"
              ? `Published to WordPress: ${result.wordpressUrl}`
              : `Pushed WordPress draft: ${result.wordpressUrl}`,
          );
          void pageQuery.refetch();
        }}
      />

      {(error || message) && (
        <div className="shrink-0 border-b border-line bg-surface px-4 py-2">
          {error ? <Alert tone="error">{error}</Alert> : null}
          {message ? (
            <Alert tone="success" data-testid="builder-success">
              {message}
            </Alert>
          ) : null}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <aside
          className="flex min-h-0 flex-col overflow-auto border-r border-line bg-surface p-3"
          data-testid="elements-panel"
        >
          <p className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Elements
          </p>
          <div className="grid gap-1.5">
            {PALETTE.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  data-testid={`palette-${item.type}`}
                  className="flex cursor-grab items-start gap-3 rounded-2xl border border-line bg-mist/40 px-3 py-2.5 text-left shadow-[var(--shadow-xs)] transition hover:border-accent/30 hover:bg-accent-soft/60 active:cursor-grabbing"
                  onDragStart={(e) => onPaletteDragStart(e, item.type)}
                  onDragEnd={clearDragState}
                  onClick={() => addElement(item.type)}
                >
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-accent/15 bg-accent-soft text-accent">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">
                      {item.label}
                    </span>
                    <span className="block text-xs text-ink-muted">
                      {item.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-auto px-1 pt-4 text-[11px] leading-relaxed text-ink-muted">
            Drag components onto the canvas. Reorder by dragging blocks on the
            page. Use Advanced for SEO and custom CSS.
          </p>
        </aside>

        <section className="flex min-h-0 flex-col overflow-hidden bg-paper">
          <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
            <div
              className={cn(
                "mx-auto overflow-hidden rounded-[28px] border border-dashed bg-surface shadow-[var(--shadow-sm)] transition-all",
                dropIndex != null ? "border-accent" : "border-line",
              )}
              style={{ maxWidth: previewMax }}
              data-testid="preview-frame"
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDropIndex(null);
                }
              }}
              onClick={() => {
                setSelectedId(null);
                if (rightPanel === "element") setRightPanel("settings");
              }}
            >
              <PageRenderer
                document={{
                  ...document,
                  settings: {
                    ...document.settings,
                    containerMaxWidth: previewMax,
                  },
                }}
                interactive
                selectedId={selectedId}
                dropIndex={dropIndex}
                onCanvasDragOver={onCanvasDragOver}
                onCanvasDrop={onCanvasDrop}
                onElementDragStart={onElementDragStart}
                onElementDragOver={onElementDragOver}
                onElementDragEnd={clearDragState}
                onSelect={(id) => {
                  setSelectedId(id);
                  setRightPanel("element");
                }}
              />
            </div>
          </div>
        </section>

        <aside className="hidden min-h-0 overflow-auto border-l border-line bg-surface p-4 xl:block">
          {rightPanel === "settings" ? (
            <PageSettingsPanel
              settings={document.settings}
              onChange={updateSettings}
            />
          ) : null}
          {rightPanel === "advanced" ? (
            <AdvancedMethodsPanel
              settings={document.settings}
              onChange={updateSettings}
            />
          ) : null}
          {rightPanel === "element" ? (
            selected ? (
              <ElementInspector
                element={selected}
                onChange={(next) => updateSelected(next)}
                onStyleChange={updateSelectedStyle}
                onDelete={() => {
                  markDocument({
                    ...document,
                    elements: reindex(
                      document.elements.filter((el) => el.id !== selected.id),
                    ),
                  });
                  setSelectedId(null);
                  setRightPanel("settings");
                }}
              />
            ) : (
              <p
                className="text-sm text-ink-muted"
                data-testid="inspector-empty"
              >
                Select an element on the canvas to edit it.
              </p>
            )
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function statusMessage(status: string) {
  return status === "PUBLISHED" ? "Page published." : "Draft saved.";
}

function PageSettingsPanel({
  settings,
  onChange,
}: {
  settings: PageSettings;
  onChange: (patch: Partial<PageSettings>) => void;
}) {
  return (
    <div className="grid gap-4" data-testid="page-settings-panel">
      <div className="flex items-center gap-2">
        <LayoutTemplate className="h-4 w-4 text-accent" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
          Page Settings
        </p>
      </div>

      <label className={FIELD_LABEL_CLASS}>
        Background URL
        <input
          className={FIELD_CLASS}
          placeholder="https://example.com"
          value={settings.backgroundUrl ?? ""}
          data-testid="settings-background-url"
          onChange={(e) => onChange({ backgroundUrl: e.target.value })}
        />
        <span className="text-[11px] font-normal leading-relaxed text-ink-muted">
          Enter a website URL. It will be loaded as a full screen background
          frame with a dark overlay behind your content.
        </span>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Border Thickness
        <select
          className={FIELD_CLASS}
          value={settings.borderThickness ?? 0}
          onChange={(e) =>
            onChange({ borderThickness: Number(e.target.value) || 0 })
          }
        >
          {BORDER_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}px
            </option>
          ))}
        </select>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Border Radius
        <select
          className={FIELD_CLASS}
          value={settings.containerRadius ?? 0}
          onChange={(e) =>
            onChange({ containerRadius: Number(e.target.value) || 0 })
          }
        >
          {RADIUS_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}px
            </option>
          ))}
        </select>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Border Color
        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-10 w-12 cursor-pointer rounded-xl border border-line bg-transparent"
            value={settings.borderColor || "#ddd5cb"}
            onChange={(e) => onChange({ borderColor: e.target.value })}
          />
          <input
            className={FIELD_CLASS}
            value={settings.borderColor || "#ddd5cb"}
            onChange={(e) => onChange({ borderColor: e.target.value })}
          />
        </div>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Container Background Color
        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-10 w-12 cursor-pointer rounded-xl border border-line bg-transparent"
            value={settings.containerBackground || "#ffffff"}
            onChange={(e) => onChange({ containerBackground: e.target.value })}
          />
          <input
            className={FIELD_CLASS}
            value={settings.containerBackground || "#ffffff"}
            onChange={(e) => onChange({ containerBackground: e.target.value })}
          />
        </div>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Page Background Color
        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-10 w-12 cursor-pointer rounded-xl border border-line bg-transparent"
            value={settings.backgroundColor || "#f6f3ee"}
            onChange={(e) => onChange({ backgroundColor: e.target.value })}
          />
          <input
            className={FIELD_CLASS}
            value={settings.backgroundColor || "#f6f3ee"}
            onChange={(e) => onChange({ backgroundColor: e.target.value })}
          />
        </div>
        <span className="text-[11px] font-normal leading-relaxed text-ink-muted">
          Controls the background color of the entire page, outside the content
          container.
        </span>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Accent color
        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-10 w-12 cursor-pointer rounded-xl border border-line bg-transparent"
            value={settings.accentColor || "#2f6bff"}
            data-testid="settings-accent-color"
            onChange={(e) => onChange({ accentColor: e.target.value })}
          />
          <input
            className={FIELD_CLASS}
            value={settings.accentColor || "#2f6bff"}
            onChange={(e) => onChange({ accentColor: e.target.value })}
          />
        </div>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Eyebrow
        <input
          className={FIELD_CLASS}
          placeholder="Limited offer"
          value={settings.eyebrow ?? ""}
          data-testid="settings-eyebrow"
          onChange={(e) => onChange({ eyebrow: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Hero badge
        <input
          className={FIELD_CLASS}
          placeholder="New"
          value={settings.heroBadge ?? ""}
          data-testid="settings-hero-badge"
          onChange={(e) => onChange({ heroBadge: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Overlay Opacity
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            value={settings.overlayOpacity ?? 55}
            className="w-full accent-[var(--color-accent)]"
            data-testid="settings-overlay"
            onChange={(e) =>
              onChange({ overlayOpacity: Number(e.target.value) })
            }
          />
          <span className="w-10 text-right text-xs tabular-nums text-ink-soft">
            {settings.overlayOpacity ?? 55}%
          </span>
        </div>
        <span className="text-[11px] font-normal leading-relaxed text-ink-muted">
          Controls how dark the overlay is on top of the background. Set a
          Background URL first.
        </span>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Container max width
        <input
          type="number"
          className={FIELD_CLASS}
          value={settings.containerMaxWidth}
          onChange={(e) =>
            onChange({ containerMaxWidth: Number(e.target.value) || 720 })
          }
        />
      </label>
    </div>
  );
}

function AdvancedMethodsPanel({
  settings,
  onChange,
}: {
  settings: PageSettings;
  onChange: (patch: Partial<PageSettings>) => void;
}) {
  return (
    <div className="grid gap-4" data-testid="advanced-methods-panel">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-accent" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
          Advanced Methods
        </p>
      </div>
      <p className="text-xs leading-relaxed text-ink-muted">
        SEO, indexing, branding, and custom CSS applied on publish and HTML
        export.
      </p>

      <label className={FIELD_LABEL_CLASS}>
        SEO title
        <input
          className={FIELD_CLASS}
          value={settings.seoTitle ?? ""}
          placeholder="Defaults to page title"
          data-testid="advanced-seo-title"
          onChange={(e) => onChange({ seoTitle: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Meta description
        <textarea
          className={cn(FIELD_CLASS, "min-h-20")}
          value={settings.seoDescription ?? ""}
          data-testid="advanced-seo-description"
          onChange={(e) => onChange({ seoDescription: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Keywords
        <input
          className={FIELD_CLASS}
          value={settings.seoKeywords ?? ""}
          placeholder="affiliate, offer, bonus"
          onChange={(e) => onChange({ seoKeywords: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Open Graph image URL
        <input
          className={FIELD_CLASS}
          value={settings.ogImage ?? ""}
          placeholder="https://…"
          onChange={(e) => onChange({ ogImage: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Favicon URL
        <input
          className={FIELD_CLASS}
          value={settings.faviconUrl ?? ""}
          onChange={(e) => onChange({ faviconUrl: e.target.value })}
        />
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Canonical URL
        <input
          className={FIELD_CLASS}
          value={settings.canonicalUrl ?? ""}
          onChange={(e) => onChange({ canonicalUrl: e.target.value })}
        />
      </label>

      <label className="flex items-start gap-2 text-xs text-ink-soft">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={Boolean(settings.noIndex)}
          data-testid="advanced-noindex"
          onChange={(e) => onChange({ noIndex: e.target.checked })}
        />
        <span>
          <span className="font-medium text-ink">No-index</span>
          <span className="mt-0.5 block text-ink-muted">
            Ask search engines not to index this page.
          </span>
        </span>
      </label>

      <label className="flex items-start gap-2 text-xs text-ink-soft">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={Boolean(settings.hideBranding)}
          onChange={(e) => onChange({ hideBranding: e.target.checked })}
        />
        <span>
          <span className="font-medium text-ink">Hide branding</span>
          <span className="mt-0.5 block text-ink-muted">
            Preference flag for exported pages (plan-gated later).
          </span>
        </span>
      </label>

      <label className={FIELD_LABEL_CLASS}>
        Custom CSS
        <textarea
          className={cn(FIELD_CLASS, "min-h-36 font-mono text-[11px]")}
          value={settings.customCss ?? ""}
          placeholder={".page h1 { letter-spacing: -0.02em; }"}
          data-testid="advanced-custom-css"
          onChange={(e) => onChange({ customCss: e.target.value })}
        />
        <span className="text-[11px] font-normal text-ink-muted">
          Injected into published/exported HTML. Scripts are not allowed.
        </span>
      </label>
    </div>
  );
}

function ImageSourceField({
  label,
  value,
  onChange,
  accept = "image/*",
  testId,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  accept?: string;
  testId?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const asset = await uploadFile(file);
      onChange(asset.url);
    } catch (err) {
      setUploadError(
        err instanceof ApiClientError ? err.message : "Upload failed",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="grid gap-1.5" data-testid={testId}>
      <span className="text-xs font-medium text-ink-soft">{label}</span>
      {value ? (
        <div className="overflow-hidden rounded-xl border border-line bg-mist/30">
          {accept.includes("video") && /\.(mp4|webm|ogg)(\?|$)/i.test(value) ? (
            <video
              src={value}
              className="max-h-36 w-full object-cover"
              muted
              playsInline
            />
          ) : (
            <img
              src={value}
              alt=""
              className="max-h-36 w-full object-cover"
            />
          )}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={uploading}
          data-testid={testId ? `${testId}-upload` : undefined}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" />
          Upload
        </Button>
        {value ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange("")}
          >
            Clear
          </Button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        data-testid={testId ? `${testId}-file` : undefined}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <Input
        label="Or paste URL"
        value={value}
        placeholder="https://… or /api/uploads/…"
        onChange={(e) => onChange(e.target.value)}
      />
      {uploadError ? (
        <p className="text-xs text-danger">{uploadError}</p>
      ) : null}
    </div>
  );
}

function ElementInspector({
  element,
  onChange,
  onStyleChange,
  onDelete,
}: {
  element: PageElement;
  onChange: (patch: Partial<PageElement>) => void;
  onStyleChange: (patch: Partial<PageElementStyle>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="grid gap-3 text-sm" data-testid="element-inspector">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
        Element ·{" "}
        <span className="capitalize text-ink">{element.type}</span>
      </p>

      {element.type === "text" ? (
        <>
          <label className={FIELD_LABEL_CLASS}>
            Content
            <textarea
              className={cn(FIELD_CLASS, "min-h-28")}
              value={element.props.content}
              data-testid="text-content"
              onChange={(e) =>
                onChange({
                  props: { ...element.props, content: e.target.value },
                } as Partial<PageElement>)
              }
            />
          </label>
          <label className={FIELD_LABEL_CLASS}>
            Variant
            <select
              className={FIELD_CLASS}
              value={element.props.variant}
              onChange={(e) =>
                onChange({
                  props: {
                    ...element.props,
                    variant: e.target.value as
                      | "heading"
                      | "subheading"
                      | "body",
                  },
                } as Partial<PageElement>)
              }
            >
              <option value="heading">Heading</option>
              <option value="subheading">Subheading</option>
              <option value="body">Body</option>
            </select>
          </label>
        </>
      ) : null}

      {element.type === "image" ? (
        <ImageSourceField
          label="Image"
          value={element.props.src}
          testId="image-src"
          accept="image/*"
          onChange={(src) =>
            onChange({
              props: { ...element.props, src },
            } as Partial<PageElement>)
          }
        />
      ) : null}

      {element.type === "video" ? (
        <ImageSourceField
          label="Video"
          value={element.props.src}
          testId="video-src"
          accept="video/*,image/*"
          onChange={(src) =>
            onChange({
              props: { ...element.props, src },
            } as Partial<PageElement>)
          }
        />
      ) : null}

      {element.type === "button" ? (
        <>
          <Input
            label="Label"
            value={element.props.label}
            onChange={(e) =>
              onChange({
                props: { ...element.props, label: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Link"
            value={element.props.href}
            onChange={(e) =>
              onChange({
                props: { ...element.props, href: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <label className={FIELD_LABEL_CLASS}>
            Variant
            <select
              className={FIELD_CLASS}
              value={element.props.variant ?? "primary"}
              data-testid="button-variant"
              onChange={(e) =>
                onChange({
                  props: {
                    ...element.props,
                    variant: e.target.value as
                      | "primary"
                      | "secondary"
                      | "ghost",
                  },
                } as Partial<PageElement>)
              }
            >
              <option value="primary">Primary</option>
              <option value="secondary">Secondary</option>
              <option value="ghost">Ghost</option>
            </select>
          </label>
        </>
      ) : null}

      {element.type === "countdown" ? (
        <>
          <Input
            label="Label"
            value={element.props.label}
            onChange={(e) =>
              onChange({
                props: { ...element.props, label: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Ends at (ISO)"
            value={element.props.endsAt ?? ""}
            onChange={(e) =>
              onChange({
                props: {
                  ...element.props,
                  endsAt: e.target.value || undefined,
                },
              } as Partial<PageElement>)
            }
          />
        </>
      ) : null}

      {element.type === "rating" ? (
        <>
          <Input
            label="Score"
            type="number"
            value={element.props.score}
            onChange={(e) =>
              onChange({
                props: {
                  ...element.props,
                  score: Number(e.target.value) || 0,
                },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Label"
            value={element.props.label}
            onChange={(e) =>
              onChange({
                props: { ...element.props, label: e.target.value },
              } as Partial<PageElement>)
            }
          />
        </>
      ) : null}

      {element.type === "html" ? (
        <label className={FIELD_LABEL_CLASS}>
          HTML (sanitised on save)
          <textarea
            className={cn(FIELD_CLASS, "min-h-32 font-mono text-xs")}
            value={element.props.html}
            onChange={(e) =>
              onChange({
                props: { ...element.props, html: e.target.value },
              } as Partial<PageElement>)
            }
          />
        </label>
      ) : null}

      {element.type === "bonus" ? (
        <>
          <Input
            label="Title"
            value={element.props.title}
            onChange={(e) =>
              onChange({
                props: { ...element.props, title: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Value label"
            value={element.props.valueLabel ?? ""}
            data-testid="bonus-value-label"
            onChange={(e) =>
              onChange({
                props: { ...element.props, valueLabel: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <ImageSourceField
            label="Bonus image"
            value={element.props.imageSrc ?? ""}
            testId="bonus-image-src"
            accept="image/*"
            onChange={(imageSrc) =>
              onChange({
                props: { ...element.props, imageSrc },
              } as Partial<PageElement>)
            }
          />
          <label className={FIELD_LABEL_CLASS}>
            Description
            <textarea
              className={cn(FIELD_CLASS, "min-h-24")}
              value={element.props.description}
              onChange={(e) =>
                onChange({
                  props: { ...element.props, description: e.target.value },
                } as Partial<PageElement>)
              }
            />
          </label>
        </>
      ) : null}

      {element.type === "optin" ? (
        <>
          <Input
            label="Heading"
            value={element.props.heading}
            onChange={(e) =>
              onChange({
                props: { ...element.props, heading: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Button label"
            value={element.props.buttonLabel}
            onChange={(e) =>
              onChange({
                props: { ...element.props, buttonLabel: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Subscription form public key"
            data-testid="optin-form-public-key"
            value={element.props.formPublicKey ?? ""}
            onChange={(e) =>
              onChange({
                props: { ...element.props, formPublicKey: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Consent checkbox label"
            value={
              element.props.consentLabel ??
              "I agree to receive marketing emails"
            }
            onChange={(e) =>
              onChange({
                props: { ...element.props, consentLabel: e.target.value },
              } as Partial<PageElement>)
            }
          />
        </>
      ) : null}

      {element.type === "spacer" ? (
        <Input
          label="Height (px)"
          type="number"
          value={element.props.height}
          data-testid="spacer-height"
          onChange={(e) =>
            onChange({
              props: {
                ...element.props,
                height: Math.min(
                  240,
                  Math.max(8, Number(e.target.value) || 32),
                ),
              },
            } as Partial<PageElement>)
          }
        />
      ) : null}

      {element.type === "divider" ? (
        <Input
          label="Label (optional)"
          value={element.props.label ?? ""}
          onChange={(e) =>
            onChange({
              props: { ...element.props, label: e.target.value },
            } as Partial<PageElement>)
          }
        />
      ) : null}

      {element.type === "testimonial" ? (
        <>
          <label className={FIELD_LABEL_CLASS}>
            Quote
            <textarea
              className={cn(FIELD_CLASS, "min-h-24")}
              value={element.props.quote}
              onChange={(e) =>
                onChange({
                  props: { ...element.props, quote: e.target.value },
                } as Partial<PageElement>)
              }
            />
          </label>
          <Input
            label="Author"
            value={element.props.author}
            onChange={(e) =>
              onChange({
                props: { ...element.props, author: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Role"
            value={element.props.role}
            onChange={(e) =>
              onChange({
                props: { ...element.props, role: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <Input
            label="Avatar URL"
            value={element.props.avatarSrc ?? ""}
            onChange={(e) =>
              onChange({
                props: { ...element.props, avatarSrc: e.target.value },
              } as Partial<PageElement>)
            }
          />
        </>
      ) : null}

      {element.type === "features" ? (
        <>
          <Input
            label="Title"
            value={element.props.title}
            onChange={(e) =>
              onChange({
                props: { ...element.props, title: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <label className={FIELD_LABEL_CLASS}>
            Items (one per line: Title | Description)
            <textarea
              className={cn(FIELD_CLASS, "min-h-32 font-mono text-xs")}
              value={element.props.items
                .map((item) => `${item.title} | ${item.description}`)
                .join("\n")}
              onChange={(e) => {
                const items = e.target.value
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .slice(0, 8)
                  .map((line) => {
                    const [titlePart, ...rest] = line.split("|");
                    return {
                      title: (titlePart ?? "").trim() || "Feature",
                      description: rest.join("|").trim(),
                    };
                  });
                onChange({
                  props: { ...element.props, items },
                } as Partial<PageElement>);
              }}
            />
          </label>
        </>
      ) : null}

      {element.type === "faq" ? (
        <>
          <Input
            label="Title"
            value={element.props.title}
            onChange={(e) =>
              onChange({
                props: { ...element.props, title: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <label className={FIELD_LABEL_CLASS}>
            Items (Q | A per line)
            <textarea
              className={cn(FIELD_CLASS, "min-h-36 font-mono text-xs")}
              value={element.props.items
                .map((item) => `${item.question} | ${item.answer}`)
                .join("\n")}
              onChange={(e) => {
                const items = e.target.value
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .slice(0, 10)
                  .map((line) => {
                    const [q, ...rest] = line.split("|");
                    return {
                      question: (q ?? "").trim() || "Question",
                      answer: rest.join("|").trim(),
                    };
                  });
                onChange({
                  props: { ...element.props, items },
                } as Partial<PageElement>);
              }}
            />
          </label>
        </>
      ) : null}

      {element.type === "guarantee" ? (
        <>
          <Input
            label="Title"
            value={element.props.title}
            onChange={(e) =>
              onChange({
                props: { ...element.props, title: e.target.value },
              } as Partial<PageElement>)
            }
          />
          <label className={FIELD_LABEL_CLASS}>
            Description
            <textarea
              className={cn(FIELD_CLASS, "min-h-24")}
              value={element.props.description}
              onChange={(e) =>
                onChange({
                  props: { ...element.props, description: e.target.value },
                } as Partial<PageElement>)
              }
            />
          </label>
        </>
      ) : null}

      <div className="grid gap-2 border-t border-line pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          Element style
        </p>
        <label className={FIELD_LABEL_CLASS}>
          Align
          <select
            className={FIELD_CLASS}
            value={element.style.textAlign ?? "left"}
            onChange={(e) =>
              onStyleChange({
                textAlign: e.target.value as "left" | "center" | "right",
              })
            }
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
        <Input
          label="Font size (px)"
          type="number"
          value={element.style.fontSize ?? ""}
          onChange={(e) =>
            onStyleChange({
              fontSize: e.target.value ? Number(e.target.value) : undefined,
            })
          }
        />
        <Input
          label="Width %"
          type="number"
          value={element.style.widthPercent ?? ""}
          onChange={(e) =>
            onStyleChange({
              widthPercent: e.target.value
                ? Number(e.target.value)
                : undefined,
            })
          }
        />
        <Input
          label="Margin top"
          type="number"
          value={element.style.marginTop ?? ""}
          onChange={(e) =>
            onStyleChange({
              marginTop: e.target.value ? Number(e.target.value) : undefined,
            })
          }
        />
        <Input
          label="Padding"
          type="number"
          value={element.style.padding ?? ""}
          onChange={(e) =>
            onStyleChange({
              padding: e.target.value ? Number(e.target.value) : undefined,
            })
          }
        />
        <Input
          label="Text colour"
          value={element.style.color ?? ""}
          onChange={(e) => onStyleChange({ color: e.target.value || undefined })}
        />
        <Input
          label="Background"
          value={element.style.backgroundColor ?? ""}
          onChange={(e) =>
            onStyleChange({
              backgroundColor: e.target.value || undefined,
            })
          }
        />
      </div>

      <Button variant="danger" onClick={onDelete}>
        Delete element
      </Button>
    </div>
  );
}
