import type { ThumbnailElement } from "@aas/shared";

export const LINE_HEIGHT = 1.15;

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
