import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ThumbnailDesign } from "@aas/shared";
import { resolveApiUrl } from "@/services/api";
import { ThumbnailSvg } from "./thumbnail-canvas";

export type ExportFormat = "png" | "jpeg";

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image"));
    reader.readAsDataURL(blob);
  });
}

/**
 * SVG rendered as an <img> cannot load external resources, so every image layer
 * is fetched (with the session cookie) and embedded as a data URL first.
 */
export async function inlineDesignImages(
  design: ThumbnailDesign,
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const sources = [
    ...new Set(
      design.elements
        .filter((el) => el.type === "image" && el.src)
        .map((el) => el.src as string),
    ),
  ];
  for (const src of sources) {
    if (src.startsWith("data:")) {
      out[src] = src;
      continue;
    }
    try {
      const res = await fetch(resolveApiUrl(src), { credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) throw new Error("not an image");
      out[src] = await blobToDataUrl(blob);
    } catch {
      throw new Error(
        "An image layer could not be loaded for export (it may be missing or blocked by the remote site). Re-upload the image or remove that layer.",
      );
    }
  }
  return out;
}

export function designToSvgMarkup(
  design: ThumbnailDesign,
  imageHrefs: Record<string, string> = {},
): string {
  return renderToStaticMarkup(
    createElement(ThumbnailSvg, {
      design,
      idPrefix: "export",
      imageHrefs,
      forExport: true,
      pixelWidth: design.width,
      pixelHeight: design.height,
    }),
  );
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The rendered design could not be decoded."));
    img.src = url;
  });
}

export async function readBlobImageSize(
  blob: Blob,
): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type RenderedExport = {
  blob: Blob;
  format: ExportFormat;
  width: number;
  height: number;
};

/** Render the design SVG onto a canvas and encode it. Dimensions are verified. */
export async function renderDesignToBlob(
  design: ThumbnailDesign,
  format: ExportFormat,
  quality = 0.92,
): Promise<RenderedExport> {
  const imageHrefs = await inlineDesignImages(design);
  const markup = designToSvgMarkup(design, imageHrefs);
  const svgBlob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);
  let img: HTMLImageElement;
  try {
    img = await loadImage(svgUrl);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }

  const canvas = document.createElement("canvas");
  canvas.width = design.width;
  canvas.height = design.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  if (format === "jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, design.width, design.height);

  const mime = format === "png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, format === "jpeg" ? quality : undefined),
  );
  if (!blob) throw new Error("The browser could not encode the image.");
  if (blob.type !== mime) {
    throw new Error(`The browser produced ${blob.type || "an unknown format"} instead of ${mime}.`);
  }

  const size = await readBlobImageSize(blob);
  if (size.width !== design.width || size.height !== design.height) {
    throw new Error(
      `Rendered size ${size.width}×${size.height} does not match the thumbnail ${design.width}×${design.height}.`,
    );
  }
  return { blob, format, width: size.width, height: size.height };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function safeFilename(name: string, ext: string): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "thumbnail";
  return `${base}.${ext}`;
}
