import type { Prisma } from "@prisma/client";
import {
  THUMBNAIL_PRESETS,
  ThumbnailDesignSchema,
  type ThumbnailDesign,
  type ThumbnailElement,
} from "@aas/shared";
import { prisma } from "../../database/prisma.js";

/**
 * SYSTEM thumbnail templates.
 *
 * Every template is an editable `designJson` document (background, rect,
 * ellipse and text layers) — never a flattened static image. All templates
 * target the YouTube preset (1280x720).
 */

export const THUMBNAIL_TEMPLATE_CATEGORIES = [
  "product_promotion",
  "affiliate_review",
  "tutorial",
  "comparison",
  "listicle",
  "educational",
  "promotional_offer",
  "announcement",
] as const;
export type ThumbnailTemplateCategory =
  (typeof THUMBNAIL_TEMPLATE_CATEGORIES)[number];

const YT = THUMBNAIL_PRESETS.youtube;
const FONT = "Inter, Arial, sans-serif";

export type SystemThumbnailTemplate = {
  key: string;
  name: string;
  category: ThumbnailTemplateCategory;
  width: number;
  height: number;
  design: ThumbnailDesign;
};

/** Empty canvas with a single solid background layer. */
export function blankDesign(
  width: number,
  height: number,
  background = "#0f172a",
): ThumbnailDesign {
  return {
    version: 1,
    width,
    height,
    background,
    elements: [
      {
        id: "background",
        type: "background",
        x: 0,
        y: 0,
        width,
        height,
        rotation: 0,
        opacity: 1,
        zIndex: 0,
        fill: background,
      },
    ],
  };
}

type LayerOpts = Partial<
  Omit<ThumbnailElement, "id" | "type" | "x" | "y" | "width" | "height">
>;

function layer(
  id: string,
  type: ThumbnailElement["type"],
  x: number,
  y: number,
  width: number,
  height: number,
  opts: LayerOpts,
): ThumbnailElement {
  return {
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    ...opts,
    id,
    type,
    x,
    y,
    width,
    height,
  };
}

function bgLayer(fill: string): ThumbnailElement {
  return layer("background", "background", 0, 0, YT.width, YT.height, {
    fill,
    zIndex: 0,
  });
}

function rect(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  opts: LayerOpts = {},
): ThumbnailElement {
  return layer(id, "rect", x, y, width, height, { fill, ...opts });
}

function ellipse(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  opts: LayerOpts = {},
): ThumbnailElement {
  return layer(id, "ellipse", x, y, width, height, { fill, ...opts });
}

function text(
  id: string,
  content: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  color: string,
  opts: LayerOpts = {},
): ThumbnailElement {
  return layer(id, "text", x, y, width, height, {
    text: content,
    fontFamily: FONT,
    fontSize,
    fontWeight: 800,
    color,
    align: "left",
    zIndex: 5,
    ...opts,
  });
}

function design(background: string, elements: ThumbnailElement[]): ThumbnailDesign {
  return {
    version: 1,
    width: YT.width,
    height: YT.height,
    background,
    elements: [bgLayer(background), ...elements],
  };
}

function buildTemplates(): SystemThumbnailTemplate[] {
  return [
    {
      key: "sys_product_promotion",
      name: "Product Spotlight",
      category: "product_promotion",
      width: YT.width,
      height: YT.height,
      design: design("#0b1220", [
        rect("panel", 0, 0, 760, 720, "#111c33", { zIndex: 1 }),
        rect("accent-bar", 60, 90, 120, 12, "#22d3ee", { zIndex: 2 }),
        text("tag", "NEW ARRIVAL", 60, 120, 600, 50, 36, "#22d3ee", {
          fontWeight: 700,
        }),
        text("title", "YOUR PRODUCT NAME", 60, 200, 660, 230, 108, "#ffffff"),
        text(
          "subtitle",
          "The smart pick for this season",
          60,
          450,
          660,
          60,
          40,
          "#cbd5e1",
          { fontWeight: 500 },
        ),
        rect("cta", 60, 555, 340, 90, "#22d3ee", { zIndex: 3, stroke: "#0b1220" }),
        text("cta-text", "SHOP NOW", 60, 575, 340, 52, 44, "#0b1220", {
          align: "center",
        }),
        ellipse("product-placeholder", 800, 130, 400, 400, "#1e3a5f", {
          zIndex: 2,
          stroke: "#22d3ee",
          strokeWidth: 8,
        }),
        text(
          "product-placeholder-label",
          "Product image",
          800,
          300,
          400,
          60,
          36,
          "#94a3b8",
          { align: "center", fontWeight: 500 },
        ),
      ]),
    },
    {
      key: "sys_affiliate_review",
      name: "Honest Review",
      category: "affiliate_review",
      width: YT.width,
      height: YT.height,
      design: design("#1a1033", [
        rect("tag-bg", 60, 70, 360, 70, "#facc15", { zIndex: 2 }),
        text("tag", "HONEST REVIEW", 60, 82, 360, 48, 38, "#1a1033", {
          align: "center",
        }),
        text("title", "IS IT WORTH IT?", 60, 180, 760, 140, 112, "#ffffff"),
        text("product", "Product Name 2026", 60, 345, 760, 70, 52, "#c4b5fd", {
          fontWeight: 600,
        }),
        rect("divider", 60, 450, 700, 8, "#facc15", { zIndex: 2 }),
        text(
          "verdict",
          "My real results after 30 days",
          60,
          480,
          700,
          60,
          38,
          "#e2e8f0",
          { fontWeight: 500 },
        ),
        ellipse("score-circle", 900, 150, 300, 300, "#facc15", { zIndex: 2 }),
        text("score", "9/10", 900, 242, 300, 120, 100, "#1a1033", {
          align: "center",
        }),
        text("score-label", "OUR RATING", 900, 475, 300, 50, 34, "#facc15", {
          align: "center",
          fontWeight: 700,
        }),
      ]),
    },
    {
      key: "sys_tutorial",
      name: "How-To Tutorial",
      category: "tutorial",
      width: YT.width,
      height: YT.height,
      design: design("#052e2b", [
        rect("stripe", 0, 0, 40, 720, "#34d399", { zIndex: 1 }),
        ellipse("step-circle", 90, 90, 150, 150, "#34d399", { zIndex: 2 }),
        text("step-number", "1", 90, 110, 150, 110, 96, "#052e2b", {
          align: "center",
        }),
        text("tag", "HOW TO", 280, 110, 600, 70, 56, "#34d399"),
        text("title", "Do This In 5 Minutes", 90, 280, 1100, 150, 110, "#ffffff"),
        text(
          "subtitle",
          "Step-by-step guide for beginners",
          90,
          460,
          1000,
          60,
          42,
          "#a7f3d0",
          { fontWeight: 500 },
        ),
        rect("footer-bg", 90, 580, 400, 70, "#0f766e", { zIndex: 2 }),
        text("footer", "NO EXPERIENCE NEEDED", 90, 592, 400, 46, 28, "#ecfeff", {
          align: "center",
          fontWeight: 700,
        }),
      ]),
    },
    {
      key: "sys_comparison",
      name: "Versus Comparison",
      category: "comparison",
      width: YT.width,
      height: YT.height,
      design: design("#0f172a", [
        rect("left-panel", 0, 0, 640, 720, "#1d4ed8", { zIndex: 1 }),
        rect("right-panel", 640, 0, 640, 720, "#dc2626", { zIndex: 1 }),
        text("left-label", "OPTION A", 40, 180, 560, 120, 90, "#ffffff", {
          align: "center",
        }),
        text("left-note", "Name the first product", 40, 320, 560, 60, 38, "#bfdbfe", {
          align: "center",
          fontWeight: 500,
        }),
        text("right-label", "OPTION B", 680, 180, 560, 120, 90, "#ffffff", {
          align: "center",
        }),
        text("right-note", "Name the second product", 680, 320, 560, 60, 38, "#fecaca", {
          align: "center",
          fontWeight: 500,
        }),
        ellipse("vs-circle", 520, 250, 240, 240, "#facc15", {
          zIndex: 3,
          stroke: "#0f172a",
          strokeWidth: 10,
        }),
        text("vs", "VS", 520, 320, 240, 100, 90, "#0f172a", { align: "center" }),
        rect("bottom-bar", 0, 600, 1280, 120, "#0f172a", {
          zIndex: 2,
          opacity: 0.85,
        }),
        text("verdict", "Which one wins?", 40, 625, 1200, 70, 56, "#ffffff", {
          align: "center",
        }),
      ]),
    },
    {
      key: "sys_listicle",
      name: "Top List",
      category: "listicle",
      width: YT.width,
      height: YT.height,
      design: design("#1c1917", [
        text("number", "7", 40, 90, 480, 480, 400, "#f97316", {
          zIndex: 2,
          align: "center",
        }),
        rect("number-underline", 70, 600, 440, 14, "#fdba74", { zIndex: 2 }),
        text("title", "BEST TOOLS", 560, 150, 700, 130, 110, "#ffffff"),
        text("title-2", "FOR YOUR NICHE", 560, 290, 700, 100, 80, "#fed7aa"),
        text(
          "subtitle",
          "Ranked and tested",
          560,
          430,
          700,
          60,
          42,
          "#d6d3d1",
          { fontWeight: 500 },
        ),
        rect("badge", 560, 540, 320, 80, "#f97316", { zIndex: 2 }),
        text("badge-text", "2026 LIST", 560, 556, 320, 50, 36, "#1c1917", {
          align: "center",
        }),
      ]),
    },
    {
      key: "sys_educational",
      name: "Explained Simply",
      category: "educational",
      width: YT.width,
      height: YT.height,
      design: design("#fef3c7", [
        rect("left-block", 0, 0, 90, 720, "#1e3a8a", { zIndex: 1 }),
        rect("tag-bg", 150, 80, 280, 64, "#1e3a8a", { zIndex: 2 }),
        text("tag", "LEARN", 150, 90, 280, 44, 34, "#fef3c7", { align: "center" }),
        text("title", "What Is This, Really?", 150, 190, 1000, 280, 120, "#1e3a8a"),
        text(
          "subtitle",
          "Explained in plain language",
          150,
          500,
          1000,
          60,
          44,
          "#92400e",
          { fontWeight: 600 },
        ),
        rect("underline", 150, 590, 520, 10, "#f59e0b", { zIndex: 2 }),
        ellipse("accent-dot", 1090, 70, 110, 110, "#f59e0b", { zIndex: 2 }),
      ]),
    },
    {
      key: "sys_promotional_offer",
      name: "Big Sale Offer",
      category: "promotional_offer",
      width: YT.width,
      height: YT.height,
      design: design("#b91c1c", [
        rect("band", 0, 560, 1280, 160, "#fde047", { zIndex: 1 }),
        text("tag", "LIMITED TIME", 60, 60, 700, 70, 56, "#fde047"),
        text("offer", "50% OFF", 60, 140, 1160, 270, 240, "#ffffff", { zIndex: 5 }),
        text("subtitle", "On your favourite product", 60, 430, 1160, 70, 52, "#fee2e2", {
          fontWeight: 600,
        }),
        text("cta", "GRAB THE DEAL TODAY  >>", 60, 595, 1160, 90, 64, "#b91c1c", {
          align: "center",
        }),
        ellipse("starburst", 1030, 60, 190, 190, "#fde047", {
          zIndex: 3,
          rotation: 12,
        }),
        text("starburst-text", "SAVE", 1030, 125, 190, 60, 48, "#b91c1c", {
          align: "center",
          rotation: 12,
        }),
      ]),
    },
    {
      key: "sys_announcement",
      name: "Big Announcement",
      category: "announcement",
      width: YT.width,
      height: YT.height,
      design: design("#312e81", [
        rect("glow", 640, -120, 760, 760, "#4f46e5", { zIndex: 1, opacity: 0.55 }),
        rect("badge-bg", 80, 100, 220, 80, "#f472b6", { zIndex: 2 }),
        text("badge", "NEW", 80, 114, 220, 56, 46, "#312e81", { align: "center" }),
        text("title", "BIG NEWS", 80, 220, 1100, 170, 150, "#ffffff"),
        text("subtitle", "Something exciting is coming", 80, 410, 1000, 70, 54, "#c7d2fe", {
          fontWeight: 600,
        }),
        rect("date-bg", 80, 540, 460, 80, "#ffffff", { zIndex: 2 }),
        text("date", "OUT 01.01.2027", 80, 556, 460, 50, 38, "#312e81", {
          align: "center",
        }),
      ]),
    },
  ];
}

/** Built once and validated lazily; returns fresh copies to avoid mutation. */
export function getSystemThumbnailTemplates(): SystemThumbnailTemplate[] {
  return buildTemplates().map((t) => ({
    ...t,
    design: ThumbnailDesignSchema.parse(t.design),
  }));
}

/**
 * Proportionally rescale a design to a new canvas size (x/width by sx,
 * y/height by sy, font sizes by the smaller factor, strokes likewise).
 */
export function scaleDesign(
  source: ThumbnailDesign,
  width: number,
  height: number,
): ThumbnailDesign {
  if (source.width === width && source.height === height) {
    return structuredClone(source);
  }
  const sx = width / source.width;
  const sy = height / source.height;
  const sMin = Math.min(sx, sy);
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    ...source,
    width,
    height,
    elements: source.elements.map((el) => ({
      ...el,
      x: round(el.x * sx),
      y: round(el.y * sy),
      width: round(el.width * sx),
      height: round(el.height * sy),
      ...(el.fontSize !== undefined
        ? {
            fontSize: Math.min(400, Math.max(8, round(el.fontSize * sMin))),
          }
        : {}),
      ...(el.strokeWidth !== undefined
        ? { strokeWidth: Math.min(64, round(el.strokeWidth * sMin)) }
        : {}),
    })),
  };
}

/**
 * Upsert all SYSTEM templates by unique `key`.
 * Safe to call repeatedly (idempotent) — also refreshes template content.
 */
export async function ensureSystemTemplates() {
  const templates = getSystemThumbnailTemplates();
  const rows = [];
  for (const t of templates) {
    const row = await prisma.thumbnailTemplate.upsert({
      where: { key: t.key },
      create: {
        key: t.key,
        name: t.name,
        category: t.category,
        width: t.width,
        height: t.height,
        designJson: t.design as unknown as Prisma.InputJsonValue,
        isSystem: true,
      },
      update: {
        name: t.name,
        category: t.category,
        width: t.width,
        height: t.height,
        designJson: t.design as unknown as Prisma.InputJsonValue,
        isSystem: true,
      },
    });
    rows.push(row);
  }
  return rows;
}
