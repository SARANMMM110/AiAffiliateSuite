import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ThumbnailDesign } from "@aas/shared";
import { ThumbnailSvg, resizeElement } from "./thumbnail-canvas";
import { clampElement, moveLayer, scaleDesign, sortedByZ } from "./design-utils";
import { designToSvgMarkup } from "./thumbnail-export";

// jsdom has no canvas; text layout falls back to an approximate glyph width.
HTMLCanvasElement.prototype.getContext = (() => null) as never;

const design: ThumbnailDesign = {
  version: 1,
  width: 1280,
  height: 720,
  background: "#0f172a",
  elements: [
    { id: "background", type: "background", x: 0, y: 0, width: 1280, height: 720, rotation: 0, opacity: 1, zIndex: 0, fill: "#0f172a" },
    { id: "box", type: "rect", x: 100, y: 100, width: 200, height: 100, rotation: 0, opacity: 1, zIndex: 1, fill: "#22d3ee" },
    { id: "title", type: "text", x: 50, y: 300, width: 600, height: 120, rotation: 0, opacity: 1, zIndex: 2, text: "Hello world", fontSize: 64, color: "#fff", align: "left" },
  ],
};

describe("thumbnail canvas helpers", () => {
  it("renders design elements as SVG", () => {
    const { container } = render(<ThumbnailSvg design={design} testId="svg" />);
    expect(screen.getByTestId("svg").getAttribute("viewBox")).toBe("0 0 1280 720");
    expect(container.querySelectorAll("[data-element-id]").length).toBe(3);
    expect(container.querySelector("text")?.textContent).toContain("Hello world");
  });

  it("serialises to an export SVG at the exact design size", () => {
    const markup = designToSvgMarkup(design);
    expect(markup).toContain('width="1280"');
    expect(markup).toContain('height="720"');
    expect(markup).toContain("xmlns=\"http://www.w3.org/2000/svg\"");
  });

  it("clamps elements inside the canvas and enforces a minimum size", () => {
    const el = clampElement({ ...design.elements[1]!, x: 1200, y: -50, width: 500 }, 1280, 720);
    expect(el.x + el.width).toBeLessThanOrEqual(1280);
    expect(el.y).toBe(0);
    const tiny = resizeElement(design.elements[1]!, "se", -500, -500, 1280, 720);
    expect(tiny.width).toBeGreaterThanOrEqual(16);
    expect(tiny.height).toBeGreaterThanOrEqual(16);
  });

  it("allows partial off-canvas placement while dragging", () => {
    const wide = clampElement(
      { ...design.elements[2]!, x: 1000, y: 10, width: 600, height: 80 },
      1280,
      720,
      "partial",
    );
    expect(wide.x).toBeGreaterThan(0);
    expect(wide.x + wide.width).toBeGreaterThan(1280);
  });

  it("reorders layers but keeps the background at the bottom", () => {
    const moved = moveLayer(design.elements, "title", "back");
    const order = sortedByZ(moved).map((e) => e.id);
    expect(order[0]).toBe("background");
    expect(order[1]).toBe("title");
    const bgMove = moveLayer(design.elements, "background", "front");
    expect(sortedByZ(bgMove)[0]?.id).toBe("background");
  });

  it("scales a template to new dimensions", () => {
    const scaled = scaleDesign(design, 1080, 1080);
    expect(scaled.width).toBe(1080);
    expect(scaled.elements.find((e) => e.id === "background")?.width).toBe(1080);
  });
});
