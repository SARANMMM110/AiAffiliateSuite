import type { ThumbnailElement } from "@aas/shared";

export const LINE_HEIGHT = 1.15;
const MIN_TEXT_BOX = 16;

let measureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtx !== undefined) return measureCtx;
  try {
    measureCtx =
      typeof document !== "undefined"
        ? document.createElement("canvas").getContext("2d")
        : null;
  } catch {
    measureCtx = null;
  }
  return measureCtx;
}

function measure(text: string, font: string): number {
  const ctx = getMeasureCtx();
  if (ctx) {
    ctx.font = font;
    return ctx.measureText(text).width;
  }
  // Fallback (SSR / jsdom): rough average glyph width.
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
  return text.length * size * 0.56;
}

export function fontShorthand(el: ThumbnailElement): string {
  const size = el.fontSize ?? 48;
  const weight = el.fontWeight ?? 700;
  const family = el.fontFamily ?? "Inter, Arial, sans-serif";
  return `${weight} ${size}px ${family}`;
}

/** Wrap text into lines that fit the element width (explicit newlines respected). */
export function layoutText(el: ThumbnailElement): string[] {
  const raw = el.text ?? "";
  const font = fontShorthand(el);
  const maxWidth = Math.max(1, el.width);
  const lines: string[] = [];
  for (const paragraph of raw.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && measure(candidate, font) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    lines.push(current);
  }
  return lines;
}

/** Pixel height needed to show every wrapped line of a text element. */
export function textContentHeight(el: ThumbnailElement): number {
  const size = el.fontSize ?? 48;
  const lines = Math.max(1, layoutText(el).length);
  return Math.max(MIN_TEXT_BOX, Math.ceil(size * LINE_HEIGHT * lines + size * 0.15));
}

/**
 * Shrink/grow the text frame around its content so drag handles match the
 * glyphs and wide empty boxes no longer trap the layer near the canvas edge.
 * Long single-line copy is capped (~70% canvas) so it wraps instead of
 * becoming an immovable full-width strip.
 */
export function fitTextFrame(
  el: ThumbnailElement,
  canvasW?: number,
  canvasH?: number,
): ThumbnailElement {
  if (el.type !== "text") return el;
  const size = el.fontSize ?? 48;
  const font = fontShorthand(el);
  const rawLines = (el.text ?? "").split(/\r?\n/);
  let contentW = MIN_TEXT_BOX;
  for (const line of rawLines) {
    contentW = Math.max(contentW, measure(line.length ? line : " ", font));
  }
  const padded = Math.ceil(contentW + size * 0.2);
  const comfortCap = canvasW ? Math.round(canvasW * 0.7) : padded;
  const width = Math.max(MIN_TEXT_BOX, Math.min(padded, comfortCap, canvasW ?? padded));
  const height = textContentHeight({ ...el, width });
  const fitted: ThumbnailElement = { ...el, width, height };
  if (canvasW && canvasH) {
    const maxW = Math.min(fitted.width, canvasW);
    const maxH = Math.min(fitted.height, canvasH);
    return {
      ...fitted,
      width: maxW,
      height: maxH,
      x: Math.min(Math.max(0, fitted.x), Math.max(0, canvasW - maxW)),
      y: Math.min(Math.max(0, fitted.y), Math.max(0, canvasH - maxH)),
    };
  }
  return fitted;
}
