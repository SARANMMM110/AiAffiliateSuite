import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { ThumbnailDesign, ThumbnailElement } from "@aas/shared";
import { resolveApiUrl } from "@/services/api";
import {
  MIN_ELEMENT_SIZE,
  clampElement,
  sortedByZ,
} from "./design-utils";
import { LINE_HEIGHT, layoutText, textContentHeight } from "./thumbnail-text";

/* -------------------------------------------------------------------------- */
/* Static SVG rendering (library previews, editor surface and PNG export)     */
/* -------------------------------------------------------------------------- */

type SvgProps = {
  design: ThumbnailDesign;
  /** Unique prefix so several SVGs on one page do not share clipPath ids. */
  idPrefix?: string;
  /** Map of image `src` → replacement href (used to inline images for export). */
  imageHrefs?: Record<string, string>;
  /** Editor mode: adds hit areas + placeholders for empty image layers. */
  interactive?: boolean;
  /** Export mode: no placeholders, absolute pixel size. */
  forExport?: boolean;
  className?: string;
  /** Fill the parent box (letterboxed) instead of sizing by aspect ratio. */
  contain?: boolean;
  /** Rendered pixel size; defaults to fluid (100% width, aspect preserved). */
  pixelWidth?: number;
  pixelHeight?: number;
  overlay?: ReactNode;
  svgRef?: Ref<SVGSVGElement>;
  onPointerDown?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  testId?: string;
};

function textAnchor(align: ThumbnailElement["align"]) {
  if (align === "center") return "middle";
  if (align === "right") return "end";
  return "start";
}

function ElementNode({
  el,
  clipId,
  imageHrefs,
  interactive,
  forExport,
}: {
  el: ThumbnailElement;
  clipId: string;
  imageHrefs?: Record<string, string>;
  interactive?: boolean;
  forExport?: boolean;
}) {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const transform = el.rotation ? `rotate(${el.rotation} ${cx} ${cy})` : undefined;
  const stroke = el.stroke && (el.strokeWidth ?? 0) > 0 ? el.stroke : undefined;

  let content: ReactNode = null;
  switch (el.type) {
    case "background":
    case "rect":
      content = (
        <rect
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          fill={el.fill ?? "none"}
          stroke={stroke}
          strokeWidth={stroke ? el.strokeWidth : undefined}
        />
      );
      break;
    case "ellipse":
      content = (
        <ellipse
          cx={cx}
          cy={cy}
          rx={el.width / 2}
          ry={el.height / 2}
          fill={el.fill ?? "none"}
          stroke={stroke}
          strokeWidth={stroke ? el.strokeWidth : undefined}
        />
      );
      break;
    case "text": {
      const size = el.fontSize ?? 48;
      const lines = layoutText(el);
      const anchor = textAnchor(el.align);
      const x =
        el.align === "center" ? cx : el.align === "right" ? el.x + el.width : el.x;
      content = (
        <text
          fontFamily={el.fontFamily ?? "Inter, Arial, sans-serif"}
          fontSize={size}
          fontWeight={el.fontWeight ?? 700}
          fill={el.color ?? "#ffffff"}
          textAnchor={anchor}
          // Hit testing goes through the transparent rect so browser text
          // selection cannot steal the drag gesture.
          style={{ whiteSpace: "pre", userSelect: "none", pointerEvents: "none" }}
        >
          {lines.map((line, i) => (
            <tspan key={i} x={x} y={el.y + size * 0.95 + i * size * LINE_HEIGHT}>
              {line || "\u00a0"}
            </tspan>
          ))}
        </text>
      );
      break;
    }
    case "image": {
      const src = el.src ?? "";
      const href = imageHrefs?.[src] ?? resolveApiUrl(src);
      if (!src) {
        content = forExport ? null : (
          <rect
            x={el.x}
            y={el.y}
            width={el.width}
            height={el.height}
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeDasharray="12 8"
            strokeWidth={3}
          />
        );
      } else {
        content = (
          <>
            <clipPath id={clipId}>
              <rect x={el.x} y={el.y} width={el.width} height={el.height} />
            </clipPath>
            <image
              href={href}
              x={el.x}
              y={el.y}
              width={el.width}
              height={el.height}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${clipId})`}
            />
          </>
        );
      }
      break;
    }
  }

  const hitH =
    el.type === "text" ? Math.max(el.height, textContentHeight(el)) : el.height;

  return (
    <g
      data-element-id={el.id}
      transform={transform}
      opacity={el.opacity === 1 ? undefined : el.opacity}
      style={
        interactive && el.type !== "background" && !el.locked
          ? { cursor: "move" }
          : undefined
      }
    >
      {content}
      {interactive && el.type !== "background" ? (
        <rect
          x={el.x}
          y={el.y}
          width={el.width}
          height={hitH}
          fill="transparent"
          pointerEvents="all"
        />
      ) : null}
      {interactive && el.type === "background" ? (
        <rect
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          fill="transparent"
          pointerEvents="all"
          data-background="true"
        />
      ) : null}
    </g>
  );
}

export function ThumbnailSvg({
  design,
  idPrefix,
  imageHrefs,
  interactive,
  forExport,
  className,
  contain,
  pixelWidth,
  pixelHeight,
  overlay,
  svgRef,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  testId,
}: SvgProps) {
  const autoId = useId().replace(/:/g, "");
  const prefix = idPrefix ?? autoId;
  const fluid = pixelWidth === undefined;
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${design.width} ${design.height}`}
      width={fluid ? undefined : pixelWidth}
      height={fluid ? undefined : pixelHeight}
      className={className}
      style={
        fluid && contain
          ? { width: "100%", height: "100%", display: "block", userSelect: "none" }
          : fluid
          ? {
              width: "100%",
              height: "auto",
              display: "block",
              aspectRatio: `${design.width} / ${design.height}`,
              userSelect: "none",
            }
          : { display: "block", touchAction: "none", userSelect: "none" }
      }
      data-testid={testId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <rect width={design.width} height={design.height} fill={design.background} />
      {sortedByZ(design.elements).map((el) => (
        <ElementNode
          key={el.id}
          el={el}
          clipId={`${prefix}-clip-${el.id}`}
          imageHrefs={imageHrefs}
          interactive={interactive}
          forExport={forExport}
        />
      ))}
      {overlay}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Interactive editor surface                                                 */
/* -------------------------------------------------------------------------- */

type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const HANDLES: Array<{ id: Handle; sx: -1 | 0 | 1; sy: -1 | 0 | 1; cursor: string }> = [
  { id: "nw", sx: -1, sy: -1, cursor: "nwse-resize" },
  { id: "n", sx: 0, sy: -1, cursor: "ns-resize" },
  { id: "ne", sx: 1, sy: -1, cursor: "nesw-resize" },
  { id: "e", sx: 1, sy: 0, cursor: "ew-resize" },
  { id: "se", sx: 1, sy: 1, cursor: "nwse-resize" },
  { id: "s", sx: 0, sy: 1, cursor: "ns-resize" },
  { id: "sw", sx: -1, sy: 1, cursor: "nesw-resize" },
  { id: "w", sx: -1, sy: 0, cursor: "ew-resize" },
];

type DragState =
  | {
      mode: "move";
      id: string;
      startX: number;
      startY: number;
      orig: ThumbnailElement;
      began: boolean;
    }
  | {
      mode: "resize";
      id: string;
      handle: Handle;
      startX: number;
      startY: number;
      orig: ThumbnailElement;
      began: boolean;
    };

export type ZoomMode = "fit" | number;

type EditorCanvasProps = {
  design: ThumbnailDesign;
  selectedId: string | null;
  zoom: ZoomMode;
  onSelect: (id: string | null) => void;
  /** Called once when a drag actually starts changing the design. */
  onTransientStart: () => void;
  /** Live update during drag/resize (not recorded in history). */
  onTransientChange: (design: ThumbnailDesign) => void;
  /** Called when the drag/resize finishes. */
  onTransientEnd: () => void;
  onScaleChange?: (scale: number) => void;
};

function rotatePoint(x: number, y: number, deg: number): [number, number] {
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [x * cos - y * sin, x * sin + y * cos];
}

export function resizeElement(
  orig: ThumbnailElement,
  handle: Handle,
  dx: number,
  dy: number,
  canvasW: number,
  canvasH: number,
): ThumbnailElement {
  const h = HANDLES.find((x) => x.id === handle)!;
  // Pointer delta in the element's local (unrotated) axes.
  const [ldx, ldy] = rotatePoint(dx, dy, -orig.rotation);
  const width = Math.max(MIN_ELEMENT_SIZE, orig.width + h.sx * ldx);
  const height = Math.max(MIN_ELEMENT_SIZE, orig.height + h.sy * ldy);
  // Keep the opposite edge/corner fixed in world space.
  const cx = orig.x + orig.width / 2;
  const cy = orig.y + orig.height / 2;
  const [ax, ay] = rotatePoint((-h.sx * orig.width) / 2, (-h.sy * orig.height) / 2, orig.rotation);
  const anchorX = cx + ax;
  const anchorY = cy + ay;
  const [nx, ny] = rotatePoint((h.sx * width) / 2, (h.sy * height) / 2, orig.rotation);
  const ncx = anchorX + nx;
  const ncy = anchorY + ny;
  return clampElement(
    { ...orig, width, height, x: ncx - width / 2, y: ncy - height / 2 },
    canvasW,
    canvasH,
  );
}

export function ThumbnailEditorCanvas({
  design,
  selectedId,
  zoom,
  onSelect,
  onTransientStart,
  onTransientChange,
  onTransientEnd,
  onScaleChange,
}: EditorCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const designRef = useRef(design);
  designRef.current = design;
  const [box, setBox] = useState({ w: 800, h: 500 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setBox({ w: el.clientWidth || 800, h: el.clientHeight || 500 });
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = 32;
  const fitScale = Math.max(
    0.05,
    Math.min((box.w - pad) / design.width, (box.h - pad) / design.height),
  );
  const scale = zoom === "fit" ? fitScale : zoom;

  useEffect(() => {
    onScaleChange?.(scale);
  }, [scale, onScaleChange]);

  const toDesignPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const d = designRef.current;
    if (!svg) return { x: 0, y: 0 };
    const r = svg.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / (r.width || 1)) * d.width,
      y: ((clientY - r.top) / (r.height || 1)) * d.height,
    };
  }, []);

  const replaceElement = (el: ThumbnailElement) => {
    const d = designRef.current;
    onTransientChange({
      ...d,
      elements: d.elements.map((e) => (e.id === el.id ? el : e)),
    });
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const target = e.target as Element;
    const handleEl = target.closest("[data-handle]");
    const elementEl = target.closest("[data-element-id]");
    const d = designRef.current;
    const p = toDesignPoint(e.clientX, e.clientY);

    if (handleEl && selectedId) {
      const orig = d.elements.find((x) => x.id === selectedId);
      if (orig && !orig.locked) {
        e.preventDefault();
        dragRef.current = {
          mode: "resize",
          id: orig.id,
          handle: handleEl.getAttribute("data-handle") as Handle,
          startX: p.x,
          startY: p.y,
          orig,
          began: false,
        };
        svgRef.current?.setPointerCapture(e.pointerId);
      }
      return;
    }

    const id = elementEl?.getAttribute("data-element-id") ?? null;
    const el = id ? d.elements.find((x) => x.id === id) : undefined;
    if (!el || el.type === "background") {
      onSelect(null);
      return;
    }
    e.preventDefault();
    onSelect(el.id);
    if (!el.locked) {
      // Prefer the live element (may already be mid-edit) as the drag origin.
      dragRef.current = {
        mode: "move",
        id: el.id,
        startX: p.x,
        startY: p.y,
        orig: el,
        began: false,
      };
      svgRef.current?.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.preventDefault();
    const p = toDesignPoint(e.clientX, e.clientY);
    const dx = p.x - drag.startX;
    const dy = p.y - drag.startY;
    if (!drag.began) {
      // ~3 CSS pixels before a click becomes a drag.
      if (Math.hypot(dx, dy) * scale < 3) return;
      drag.began = true;
      onTransientStart();
    }
    const d = designRef.current;
    if (drag.mode === "move") {
      replaceElement(
        clampElement(
          { ...drag.orig, x: drag.orig.x + dx, y: drag.orig.y + dy },
          d.width,
          d.height,
          "partial",
        ),
      );
    } else {
      replaceElement(resizeElement(drag.orig, drag.handle, dx, dy, d.width, d.height));
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    if (drag?.began) onTransientEnd();
  };

  const selected = design.elements.find((el) => el.id === selectedId);
  const handleSize = 12 / scale;

  let overlay: ReactNode = null;
  if (selected && selected.type !== "background") {
    const boxH =
      selected.type === "text"
        ? Math.max(selected.height, textContentHeight(selected))
        : selected.height;
    const cx = selected.x + selected.width / 2;
    const cy = selected.y + boxH / 2;
    overlay = (
      <g
        data-testid="selection-overlay"
        transform={selected.rotation ? `rotate(${selected.rotation} ${cx} ${cy})` : undefined}
      >
        {/* Drag surface so the whole selection box moves the layer, not just glyphs. */}
        <rect
          data-element-id={selected.id}
          x={selected.x}
          y={selected.y}
          width={selected.width}
          height={boxH}
          fill="transparent"
          pointerEvents="all"
          style={{ cursor: selected.locked ? "default" : "move" }}
        />
        <rect
          x={selected.x}
          y={selected.y}
          width={selected.width}
          height={boxH}
          fill="none"
          stroke="#0f6b5c"
          strokeWidth={2 / scale}
          strokeDasharray={`${6 / scale} ${4 / scale}`}
          pointerEvents="none"
        />
        {!selected.locked
          ? HANDLES.map((h) => {
              // Resize against the stored box so handle math matches element bounds.
              const hx = selected.x + ((h.sx + 1) / 2) * selected.width;
              const hy = selected.y + ((h.sy + 1) / 2) * selected.height;
              return (
                <rect
                  key={h.id}
                  data-handle={h.id}
                  x={hx - handleSize / 2}
                  y={hy - handleSize / 2}
                  width={handleSize}
                  height={handleSize}
                  fill="#ffffff"
                  stroke="#0f6b5c"
                  strokeWidth={2 / scale}
                  style={{ cursor: h.cursor }}
                />
              );
            })
          : null}
      </g>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="flex h-[min(70vh,640px)] min-h-[320px] items-center justify-center overflow-auto rounded-2xl border border-line bg-[repeating-conic-gradient(#ece8dc_0%_25%,#f6f3ea_0%_50%)] bg-[length:20px_20px] p-4"
      data-testid="thumbnail-canvas-viewport"
      style={{ touchAction: "none" }}
    >
      <div
        className="shrink-0 shadow-[0_20px_60px_rgba(20,32,27,0.18)]"
        style={{ width: design.width * scale, height: design.height * scale }}
      >
        <ThumbnailSvg
          design={design}
          idPrefix="editor"
          interactive
          pixelWidth={design.width * scale}
          pixelHeight={design.height * scale}
          overlay={overlay}
          svgRef={svgRef}
          testId="thumbnail-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
      </div>
    </div>
  );
}

