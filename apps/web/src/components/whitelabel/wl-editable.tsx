import {
  useLayoutEffect,
  useRef,
  type ElementType,
  type ReactNode,
} from "react";
import { Link, type To } from "react-router-dom";
import { ImagePlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWlEdit, type WlTextField } from "./wl-edit-context";

export { useWlEdit } from "./wl-edit-context";

/** True while rendering inside the Whitelabel studio (edit on or off). */
export function useWlStudio() {
  return useWlEdit() != null;
}

/** Blocks all anchor navigation while inside the Whitelabel studio. */
export function WlNavGuard({ children }: { children: ReactNode }) {
  const inStudio = useWlStudio();
  if (!inStudio) return <>{children}</>;
  return (
    <div
      onClickCapture={(e) => {
        const target = e.target as HTMLElement | null;
        const anchor = target?.closest?.("a");
        if (anchor) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onSubmitCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}

type WlTextProps = {
  field: WlTextField;
  as?: ElementType;
  className?: string;
  multiline?: boolean;
  placeholder?: string;
  children: ReactNode;
};

/** Click any branded wording and type — Canva-style inline edit. */
export function WlText({
  field,
  as: Tag = "span",
  className,
  multiline = false,
  placeholder,
  children,
}: WlTextProps) {
  const edit = useWlEdit();
  const ref = useRef<HTMLElement | null>(null);
  const enabled = Boolean(edit?.enabled);
  const text = String(children ?? "");

  useLayoutEffect(() => {
    if (!enabled || !ref.current) return;
    if (document.activeElement === ref.current) return;
    if (ref.current.innerText !== text) {
      ref.current.innerText = text;
    }
  }, [text, enabled]);

  if (!enabled || !edit) {
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <Tag
      ref={ref as never}
      className={cn(
        "wl-inline-edit relative cursor-text outline-none transition",
        "rounded-sm hover:ring-2 hover:ring-accent/45 hover:ring-offset-2",
        "focus:ring-2 focus:ring-accent focus:ring-offset-2",
        className,
      )}
      contentEditable
      suppressContentEditableWarning
      data-wl-field={field}
      data-placeholder={placeholder || "Click to edit"}
      role="textbox"
      aria-label={`Edit ${field}`}
      title="Click to edit"
      onMouseDown={(e: React.MouseEvent) => e.stopPropagation()}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const next = (e.currentTarget.innerText || "")
          .replace(/\u00a0/g, " ")
          .trim();
        edit.setField(field, next);
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (!multiline && e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
        e.stopPropagation();
      }}
      onClick={(e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    />
  );
}

type WlMenuTextProps = {
  path: string;
  className?: string;
  children: ReactNode;
};

export function WlMenuText({ path, className, children }: WlMenuTextProps) {
  const edit = useWlEdit();
  const ref = useRef<HTMLSpanElement>(null);
  const enabled = Boolean(edit?.enabled);
  const text = String(children ?? "");

  useLayoutEffect(() => {
    if (!enabled || !ref.current) return;
    if (document.activeElement === ref.current) return;
    if (ref.current.innerText !== text) {
      ref.current.innerText = text;
    }
  }, [text, enabled]);

  if (!enabled || !edit) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span
      ref={ref}
      className={cn(
        "wl-inline-edit block cursor-text outline-none transition",
        "rounded-sm hover:ring-2 hover:ring-white/55",
        "focus:ring-2 focus:ring-white",
        className,
      )}
      contentEditable
      suppressContentEditableWarning
      data-wl-menu={path}
      role="textbox"
      aria-label={`Edit menu ${path}`}
      title="Click to rename"
      onMouseDown={(e) => e.stopPropagation()}
      onBlur={(e) => {
        const next = (e.currentTarget.innerText || "")
          .replace(/\u00a0/g, " ")
          .trim();
        edit.setMenuLabel(path, next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    />
  );
}

/**
 * Link that never navigates inside the Whitelabel studio.
 * Outside the studio it behaves as a normal React Router link.
 */
export function WlSafeLink({
  to,
  href,
  className,
  children,
  onClick,
}: {
  to?: To;
  href?: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const inStudio = useWlStudio();

  if (inStudio) {
    return (
      <span
        className={cn(className, "cursor-default")}
        role="link"
        aria-disabled="true"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onMouseDown={(e) => e.preventDefault()}
      >
        {children}
      </span>
    );
  }

  if (href) {
    return (
      <a href={href} className={className} onClick={onClick}>
        {children}
      </a>
    );
  }

  return (
    <Link to={to ?? "/"} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}

/** Editable button / CTA label (saved under menuLabels `__btn.*`). */
export function WlBtnLabel({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <WlMenuText path={`__btn.${id}`} className={cn("inline", className)}>
      {children}
    </WlMenuText>
  );
}

/** Click logo to upload a replacement. */
export function WlLogo({
  src,
  alt,
  className,
  fallback,
}: {
  src: string | null;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
}) {
  const edit = useWlEdit();
  const enabled = Boolean(edit?.enabled && edit.onUploadLogo);

  if (!enabled || !edit?.onUploadLogo) {
    if (src) return <img src={src} alt={alt || ""} className={className} />;
    return <>{fallback}</>;
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        edit.onUploadLogo?.();
      }}
      className={cn(
        "group relative inline-flex items-center justify-center rounded-xl outline-none transition",
        "hover:ring-2 hover:ring-accent/50 focus:ring-2 focus:ring-accent",
        className,
      )}
      aria-label="Upload logo"
      title="Click to upload logo"
    >
      {src ? (
        <img src={src} alt={alt || ""} className="h-full w-auto max-w-full object-contain" />
      ) : (
        fallback ?? (
          <span className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-semibold opacity-80">
            <ImagePlus className="h-3.5 w-3.5" />
            Add logo
          </span>
        )
      )}
      <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white opacity-0 shadow-sm transition group-hover:opacity-100">
        Upload
      </span>
    </button>
  );
}
