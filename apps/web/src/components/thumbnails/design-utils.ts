import type { ThumbnailDesign, ThumbnailElement } from "@aas/shared";
import { randomUUID } from "@/lib/id";
import { fitTextFrame } from "./thumbnail-text";

export const MIN_ELEMENT_SIZE = 16;
export const MAX_ELEMENTS = 200;

export const FONT_OPTIONS = [
  { value: "Inter, Arial, sans-serif", label: "Inter / Arial" },
  { value: "Arial Black, Arial, sans-serif", label: "Arial Black" },
  { value: "Impact, Haettenschweiler, sans-serif", label: "Impact" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Trebuchet MS, sans-serif", label: "Trebuchet MS" },
  { value: "Verdana, sans-serif", label: "Verdana" },
  { value: "Courier New, monospace", label: "Courier New" },
] as const;

export const FONT_WEIGHTS = [
  { value: "400", label: "Regular" },
  { value: "600", label: "Semi-bold" },
  { value: "700", label: "Bold" },
  { value: "800", label: "Extra bold" },
  { value: "900", label: "Black" },
] as const;

export function newElementId(): string {
  return `el-${randomUUID().slice(0, 8)}`;
}

export function sortedByZ(elements: ThumbnailElement[]): ThumbnailElement[] {
  return elements
    .map((el, i) => ({ el, i }))
    .sort((a, b) => a.el.zIndex - b.el.zIndex || a.i - b.i)
    .map((x) => x.el);
}

/** Re-number zIndex as 0..n-1 following current stacking order. */
export function normalizeZ(elements: ThumbnailElement[]): ThumbnailElement[] {
  const order = new Map(sortedByZ(elements).map((el, i) => [el.id, i]));
  return elements.map((el) => ({ ...el, zIndex: order.get(el.id) ?? el.zIndex }));
}

export function topZ(elements: ThumbnailElement[]): number {
  return elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
}

export type LayerMove = "up" | "down" | "front" | "back";

export function moveLayer(
  elements: ThumbnailElement[],
  id: string,
  move: LayerMove,
): ThumbnailElement[] {
  const ordered = sortedByZ(elements);
  const index = ordered.findIndex((e) => e.id === id);
  if (index < 0) return elements;
  // The background layer always stays at the bottom.
  const floor = ordered[0]?.type === "background" ? 1 : 0;
  let target = index;
  if (move === "up") target = Math.min(ordered.length - 1, index + 1);
  if (move === "down") target = Math.max(floor, index - 1);
  if (move === "front") target = ordered.length - 1;
  if (move === "back") target = floor;
  if (ordered[index]?.type === "background" || target === index) return elements;
  const [item] = ordered.splice(index, 1);
  ordered.splice(target, 0, item!);
  const z = new Map(ordered.map((e, i) => [e.id, i]));
  return elements.map((e) => ({ ...e, zIndex: z.get(e.id) ?? e.zIndex }));
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Keep an element usable on the canvas.
 * - Default: box stays fully inside (resize / create).
 * - `partial`: while dragging, keep a handleable sliver on-canvas so wide
 *   text frames can still travel to the edges.
 */
export function clampElement(
  el: ThumbnailElement,
  canvasW: number,
  canvasH: number,
  mode: "contain" | "partial" = "contain",
): ThumbnailElement {
  const width = clamp(el.width, MIN_ELEMENT_SIZE, canvasW);
  const height = clamp(el.height, MIN_ELEMENT_SIZE, canvasH);
  if (mode === "partial") {
    const keepX = Math.min(48, Math.max(16, width * 0.25));
    const keepY = Math.min(48, Math.max(16, height * 0.25));
    return {
      ...el,
      width,
      height,
      x: clamp(el.x, keepX - width, canvasW - keepX),
      y: clamp(el.y, keepY - height, canvasH - keepY),
    };
  }
  if (el.rotation % 360 === 0) {
    return {
      ...el,
      width,
      height,
      x: clamp(el.x, 0, canvasW - width),
      y: clamp(el.y, 0, canvasH - height),
    };
  }
  const cx = clamp(el.x + width / 2, 0, canvasW);
  const cy = clamp(el.y + height / 2, 0, canvasH);
  return { ...el, width, height, x: cx - width / 2, y: cy - height / 2 };
}

type NewKind = "text" | "rect" | "ellipse" | "image";

export function createElement(
  kind: NewKind,
  design: ThumbnailDesign,
  opts: { src?: string } = {},
): ThumbnailElement {
  const z = topZ(design.elements) + 1;
  const base = {
    id: newElementId(),
    rotation: 0,
    opacity: 1,
    zIndex: z,
  };
  const w = design.width;
  const h = design.height;
  if (kind === "text") {
    const fontSize = Math.max(24, Math.round(h * 0.1));
    const draft: ThumbnailElement = {
      ...base,
      type: "text",
      x: 0,
      y: Math.round(h * 0.4),
      width: Math.round(w * 0.5),
      height: Math.round(fontSize * 1.4),
      text: "New text",
      fontFamily: FONT_OPTIONS[0].value,
      fontSize,
      fontWeight: 800,
      color: "#ffffff",
      align: "left",
    };
    const fitted = fitTextFrame(draft, w, h);
    return {
      ...fitted,
      x: Math.round((w - fitted.width) / 2),
      y: Math.round(h * 0.4),
    };
  }
  if (kind === "rect") {
    const width = Math.round(w * 0.3);
    const height = Math.round(h * 0.2);
    return {
      ...base,
      type: "rect",
      x: Math.round((w - width) / 2),
      y: Math.round((h - height) / 2),
      width,
      height,
      fill: "#22d3ee",
    };
  }
  if (kind === "ellipse") {
    const size = Math.round(Math.min(w, h) * 0.3);
    return {
      ...base,
      type: "ellipse",
      x: Math.round((w - size) / 2),
      y: Math.round((h - size) / 2),
      width: size,
      height: size,
      fill: "#f97316",
    };
  }
  const width = Math.round(w * 0.4);
  const height = Math.round(h * 0.4);
  return {
    ...base,
    type: "image",
    x: Math.round((w - width) / 2),
    y: Math.round((h - height) / 2),
    width,
    height,
    src: opts.src ?? "",
  };
}

export function duplicateElement(
  elements: ThumbnailElement[],
  id: string,
  canvasW: number,
  canvasH: number,
): { elements: ThumbnailElement[]; newId: string | null } {
  const src = elements.find((e) => e.id === id);
  if (!src || src.type === "background" || elements.length >= MAX_ELEMENTS) {
    return { elements, newId: null };
  }
  const offset = Math.round(Math.min(canvasW, canvasH) * 0.03) + 4;
  const copy = clampElement(
    {
      ...structuredClone(src),
      id: newElementId(),
      x: src.x + offset,
      y: src.y + offset,
      zIndex: topZ(elements) + 1,
    },
    canvasW,
    canvasH,
  );
  return { elements: [...elements, copy], newId: copy.id };
}

/** Insert an image layer directly above the background, below everything else. */
export function addBackgroundImage(
  design: ThumbnailDesign,
  src: string,
): { design: ThumbnailDesign; id: string } {
  const bgIndex = sortedByZ(design.elements).findIndex((e) => e.type === "background");
  const insertAt = bgIndex >= 0 ? bgIndex + 1 : 0;
  const ordered = sortedByZ(design.elements);
  const el: ThumbnailElement = {
    id: newElementId(),
    type: "image",
    x: 0,
    y: 0,
    width: design.width,
    height: design.height,
    rotation: 0,
    opacity: 1,
    zIndex: 0,
    src,
  };
  ordered.splice(insertAt, 0, el);
  const z = new Map(ordered.map((e, i) => [e.id, i]));
  return {
    id: el.id,
    design: {
      ...design,
      elements: [...design.elements, el].map((e) => ({
        ...e,
        zIndex: z.get(e.id) ?? e.zIndex,
      })),
    },
  };
}

/** Scale a design (e.g. a template) to new canvas dimensions. */
export function scaleDesign(
  design: ThumbnailDesign,
  width: number,
  height: number,
): ThumbnailDesign {
  const sx = width / design.width;
  const sy = height / design.height;
  const sf = Math.min(sx, sy);
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    ...design,
    width,
    height,
    elements: design.elements.map((el) => {
      if (el.type === "background") return { ...el, x: 0, y: 0, width, height };
      return {
        ...el,
        x: r(el.x * sx),
        y: r(el.y * sy),
        width: r(el.width * sx),
        height: r(el.height * sy),
        ...(el.fontSize !== undefined
          ? { fontSize: clamp(r(el.fontSize * sf), 8, 400) }
          : {}),
        ...(el.strokeWidth !== undefined
          ? { strokeWidth: clamp(r(el.strokeWidth * sf), 0, 64) }
          : {}),
      };
    }),
  };
}

/** Set the canvas background colour on both `design.background` and the background layer. */
export function setDesignBackground(
  design: ThumbnailDesign,
  color: string,
): ThumbnailDesign {
  return {
    ...design,
    background: color,
    elements: design.elements.map((el) =>
      el.type === "background" ? { ...el, fill: color } : el,
    ),
  };
}

/** Normalise a CSS colour to #rrggbb for <input type="color">. */
export function toColorInput(value: string | undefined, fallback = "#000000"): string {
  if (!value) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const [, r, g, b] = value;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}
