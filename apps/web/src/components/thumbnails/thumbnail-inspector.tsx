import type { ThumbnailElement } from "@aas/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FONT_OPTIONS, toColorInput, type LayerMove } from "./design-utils";
import { fitTextFrame } from "./thumbnail-text";

export type ElementPatch = Partial<ThumbnailElement>;

function ColorField({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  testId?: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium text-ink-soft">{label}</span>
      <input
        type="color"
        data-testid={testId}
        value={toColorInput(value)}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full cursor-pointer rounded-xl border border-line bg-white p-1"
      />
    </label>
  );
}

/** Simple inspector: text content + colours only (no advanced layout controls). */
export function ElementInspector({
  element,
  canvasWidth,
  canvasHeight,
  onPatch,
  onDelete,
}: {
  element: ThumbnailElement;
  canvasWidth: number;
  canvasHeight: number;
  uploading: boolean;
  onPatch: (patch: ElementPatch, key: string) => void;
  onLayer: (move: LayerMove) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onUploadImage: (file: File) => void;
}) {
  const k = (field: string) => `${element.id}:${field}`;

  const patchText = (patch: ElementPatch, key: string) => {
    const fitted = fitTextFrame({ ...element, ...patch }, canvasWidth, canvasHeight);
    onPatch(
      {
        ...patch,
        width: fitted.width,
        height: fitted.height,
        x: fitted.x,
        y: fitted.y,
      },
      key,
    );
  };

  if (element.type === "background") {
    return (
      <div className="grid gap-3" data-testid="inspector-background">
        <p className="text-sm font-semibold">Background</p>
        <ColorField
          label="Background colour"
          testId="inspector-bg-color"
          value={element.fill}
          onChange={(v) => onPatch({ fill: v }, k("fill"))}
        />
        <p className="text-xs text-ink-soft">
          Change the canvas colour, or select text on the image to edit it.
        </p>
      </div>
    );
  }

  if (element.type === "text") {
    return (
      <div className="grid gap-4" data-testid="inspector-element">
        <p className="text-sm font-semibold">Text</p>
        <Textarea
          label="Text"
          data-testid="inspector-text"
          rows={3}
          value={element.text ?? ""}
          maxLength={2000}
          onChange={(e) => patchText({ text: e.target.value }, k("text"))}
        />
        <ColorField
          label="Text colour"
          testId="inspector-color"
          value={element.color}
          onChange={(v) => onPatch({ color: v }, k("color"))}
        />
        <Select
          label="Font"
          data-testid="inspector-font"
          value={
            FONT_OPTIONS.some((f) => f.value === element.fontFamily)
              ? element.fontFamily
              : FONT_OPTIONS[0].value
          }
          options={FONT_OPTIONS}
          onChange={(e) => patchText({ fontFamily: e.target.value }, k("fontFamily"))}
        />
        <Input
          label="Size (px)"
          type="number"
          data-testid="inspector-font-size"
          min={8}
          max={400}
          value={element.fontSize ?? 48}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v)) {
              patchText({ fontSize: Math.min(400, Math.max(8, v)) }, k("fontSize"));
            }
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="X"
            type="number"
            data-testid="inspector-x"
            value={Math.round(element.x)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) onPatch({ x: v }, k("x"));
            }}
          />
          <Input
            label="Y"
            type="number"
            data-testid="inspector-y"
            value={Math.round(element.y)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) onPatch({ y: v }, k("y"));
            }}
          />
        </div>
        <Button variant="danger" data-testid="element-delete" onClick={onDelete}>
          Delete text
        </Button>
      </div>
    );
  }

  // Image / shape layers from AI — only allow colour-like tweaks where relevant, plus delete.
  if (element.type === "rect" || element.type === "ellipse") {
    return (
      <div className="grid gap-4" data-testid="inspector-element">
        <p className="text-sm font-semibold capitalize">{element.type}</p>
        <ColorField
          label="Colour"
          testId="inspector-fill"
          value={element.fill}
          onChange={(v) => onPatch({ fill: v }, k("fill"))}
        />
        <Button variant="danger" data-testid="element-delete" onClick={onDelete}>
          Delete
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3" data-testid="inspector-element">
      <p className="text-sm font-semibold">Image layer</p>
      <p className="text-xs text-ink-soft">
        AI background image. Add text on top, or delete this layer.
      </p>
      <Button variant="danger" data-testid="element-delete" onClick={onDelete}>
        Delete
      </Button>
    </div>
  );
}
