import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Bold,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Underline,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
};

type SavedRange = Range | null;

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-lg transition",
        active
          ? "bg-accent-soft text-accent"
          : "text-ink-soft hover:bg-mist hover:text-ink",
      )}
      onMouseDown={(e) => {
        // Keep editor selection — do not let the button steal focus.
        e.preventDefault();
      }}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function isEditorEmpty(html: string) {
  const text = html
    .replace(/<br\s*\/?>/gi, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/<[^>]+>/g, "")
    .trim();
  return !text;
}

export function EmailRichEditor({
  value,
  onChange,
  placeholder = "Compose your email here. Use the toolbar for formatting, links, and more.",
  className,
  "data-testid": testId,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRange = useRef<SavedRange>(null);
  const lastEmitted = useRef(value);
  const [fontSize, setFontSize] = useState("3");
  const [active, setActive] = useState({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
  });
  const empty = isEditorEmpty(value);

  const rememberSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const el = editorRef.current;
    if (!el) return;
    if (el.contains(range.commonAncestorContainer)) {
      savedRange.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const el = editorRef.current;
    const range = savedRange.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    if (range) {
      try {
        sel.addRange(range);
        return;
      } catch {
        // fall through — place caret at end
      }
    }
    const end = document.createRange();
    end.selectNodeContents(el);
    end.collapse(false);
    sel.addRange(end);
  }, []);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastEmitted.current = html;
    onChange(html);
  }, [onChange]);

  const refreshActive = useCallback(() => {
    try {
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        strike: document.queryCommandState("strikeThrough"),
      });
    } catch {
      // ignore
    }
  }, []);

  const run = useCallback(
    (command: string, commandValue?: string) => {
      restoreSelection();
      // formatBlock is quirky across browsers — wrap tag name.
      let value = commandValue;
      if (command === "formatBlock" && value && !value.startsWith("<")) {
        value = `<${value}>`;
      }
      document.execCommand(command, false, value);
      rememberSelection();
      emitChange();
      refreshActive();
    },
    [emitChange, refreshActive, rememberSelection, restoreSelection],
  );

  const insertLink = () => {
    restoreSelection();
    const existing = document.queryCommandValue("createLink");
    const url = window.prompt("Link URL", existing || "https://");
    if (!url) return;
    if (url === "https://" || url === "http://") return;
    document.execCommand("createLink", false, url);
    rememberSelection();
    emitChange();
  };

  // Keep DOM in sync when parent resets value externally (e.g. after send).
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmitted.current) return;
    el.innerHTML = value || "";
    lastEmitted.current = value;
  }, [value]);

  useEffect(() => {
    const onSelChange = () => {
      const el = editorRef.current;
      const sel = window.getSelection();
      if (!el || !sel || sel.rangeCount === 0) return;
      if (el.contains(sel.anchorNode)) {
        rememberSelection();
        refreshActive();
      }
    };
    document.addEventListener("selectionchange", onSelChange);
    return () => document.removeEventListener("selectionchange", onSelChange);
  }, [refreshActive, rememberSelection]);

  return (
    <div className={cn("grid gap-3", className)}>
      <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-paper p-1.5">
        <ToolbarButton label="Heading 1" onClick={() => run("formatBlock", "h1")}>
          <Heading1 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton label="Heading 2" onClick={() => run("formatBlock", "h2")}>
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-line" />
        <label
          className="relative grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-soft hover:bg-mist hover:text-ink"
          title="Text color"
          onMouseDown={(e) => {
            e.preventDefault();
            rememberSelection();
          }}
        >
          <span className="text-sm font-bold">T</span>
          <input
            type="color"
            defaultValue="#0f172a"
            className="absolute inset-0 cursor-pointer opacity-0"
            onMouseDown={() => rememberSelection()}
            onChange={(e) => run("foreColor", e.target.value)}
          />
        </label>
        <ToolbarButton
          label="Bold"
          active={active.bold}
          onClick={() => run("bold")}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={active.italic}
          onClick={() => run("italic")}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={active.underline}
          onClick={() => run("underline")}
        >
          <Underline className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Strikethrough"
          active={active.strike}
          onClick={() => run("strikeThrough")}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-line" />
        <ToolbarButton
          label="Bullet list"
          onClick={() => run("insertUnorderedList")}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          onClick={() => run("insertOrderedList")}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Blockquote"
          onClick={() => run("formatBlock", "blockquote")}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton label="Link" onClick={insertLink}>
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Clear formatting"
          onClick={() => {
            run("removeFormat");
            run("formatBlock", "p");
          }}
        >
          <RemoveFormatting className="h-4 w-4" />
        </ToolbarButton>
        <select
          aria-label="Font size"
          className="ml-auto rounded-xl border border-line bg-surface px-2.5 py-1.5 text-xs text-ink outline-none"
          value={fontSize}
          onMouseDown={() => rememberSelection()}
          onChange={(e) => {
            const next = e.target.value;
            setFontSize(next);
            run("fontSize", next);
          }}
        >
          <option value="2">Small</option>
          <option value="3">Normal</option>
          <option value="4">Large</option>
          <option value="5">XL</option>
        </select>
      </div>

      <div className="relative">
        {empty ? (
          <p className="pointer-events-none absolute left-3.5 top-3 z-0 text-sm text-ink-muted">
            {placeholder}
          </p>
        ) : null}
        <div
          ref={editorRef}
          data-testid={testId}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Email content"
          className="relative z-10 min-h-[280px] rounded-2xl border border-line bg-paper px-3.5 py-3 text-sm leading-relaxed text-ink outline-none transition focus:border-accent focus:bg-surface focus:shadow-[var(--shadow-focus)] empty:before:content-[''] [&_a]:text-accent [&_a]:underline [&_blockquote]:my-2 [&_blockquote]:border-l-4 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:italic [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
          onInput={() => {
            rememberSelection();
            emitChange();
            refreshActive();
          }}
          onBlur={() => {
            rememberSelection();
            emitChange();
          }}
          onKeyUp={refreshActive}
          onMouseUp={refreshActive}
          onPaste={(e) => {
            // Prefer plain text paste so formatting stays predictable.
            e.preventDefault();
            const text = e.clipboardData.getData("text/plain");
            restoreSelection();
            document.execCommand("insertText", false, text);
            emitChange();
          }}
          onFocus={() => {
            const el = editorRef.current;
            if (!el) return;
            if (!el.innerHTML.trim()) {
              // Seed a paragraph so caret and formatBlock work immediately.
              el.innerHTML = "<p><br></p>";
              const sel = window.getSelection();
              const range = document.createRange();
              const p = el.firstChild;
              if (p) {
                range.setStart(p, 0);
                range.collapse(true);
                sel?.removeAllRanges();
                sel?.addRange(range);
              }
              rememberSelection();
            }
          }}
        />
      </div>
    </div>
  );
}

export function richEditorHasContent(html: string) {
  return !isEditorEmpty(html);
}
