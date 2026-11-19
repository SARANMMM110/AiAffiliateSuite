import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "error" | "info";

export type ToastInput = {
  title?: string;
  message: string;
  tone?: ToastTone;
  durationMs?: number;
};

type ToastItem = {
  id: string;
  title?: string;
  message: string;
  tone: ToastTone;
  durationMs: number;
};

type ToastApi = {
  push: (input: ToastInput) => string;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
  dismiss: (id: string) => void;
};

const DEFAULT_DURATION = 4200;
const MAX_VISIBLE = 4;

const ToastContext = createContext<ToastApi | null>(null);

let pushExternal: ((input: ToastInput) => string) | null = null;

/** Imperative helpers for non-hook call sites. */
export const toast = {
  push: (input: ToastInput) => pushExternal?.(input) ?? "",
  success: (message: string, title?: string) =>
    pushExternal?.({ message, title, tone: "success" }) ?? "",
  error: (message: string, title?: string) =>
    pushExternal?.({ message, title, tone: "error" }) ?? "",
  info: (message: string, title?: string) =>
    pushExternal?.({ message, title, tone: "info" }) ?? "",
};

function toneMeta(tone: ToastTone) {
  if (tone === "success") {
    return {
      Icon: CheckCircle2,
      frame: "border-ok/25 bg-surface text-ink",
      icon: "text-ok",
      bar: "bg-ok",
    };
  }
  if (tone === "error") {
    return {
      Icon: XCircle,
      frame: "border-danger/25 bg-surface text-ink",
      icon: "text-danger",
      bar: "bg-danger",
    };
  }
  return {
    Icon: Info,
    frame: "border-accent/25 bg-surface text-ink",
    icon: "text-accent",
    bar: "bg-accent",
  };
}

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const meta = toneMeta(item.tone);
  const Icon = meta.Icon;

  useEffect(() => {
    if (item.durationMs <= 0) return;
    const t = window.setTimeout(() => onDismiss(item.id), item.durationMs);
    return () => window.clearTimeout(t);
  }, [item.durationMs, item.id, onDismiss]);

  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      data-testid={`toast-${item.tone}`}
      className={cn(
        "pointer-events-auto relative w-[min(100%,22rem)] overflow-hidden rounded-2xl border shadow-[var(--shadow-md)]",
        "animate-[toast-in_220ms_ease-out]",
        meta.frame,
      )}
    >
      <div className={cn("absolute inset-y-0 left-0 w-1", meta.bar)} aria-hidden />
      <div className="flex items-start gap-3 px-4 py-3.5 pl-4">
        <Icon
          className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", meta.icon)}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          {item.title ? (
            <p className="text-sm font-semibold text-ink">{item.title}</p>
          ) : null}
          <p
            className={cn(
              "text-sm leading-snug text-ink-soft",
              item.title && "mt-0.5",
            )}
          >
            {item.message}
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          className="shrink-0 rounded-lg p-1 text-ink-muted transition hover:bg-mist hover:text-ink"
          onClick={() => onDismiss(item.id)}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = `toast-${Date.now()}-${seq.current++}`;
      const next: ToastItem = {
        id,
        title: input.title,
        message: input.message,
        tone: input.tone ?? "info",
        durationMs: input.durationMs ?? DEFAULT_DURATION,
      };
      setItems((prev) => [...prev, next].slice(-MAX_VISIBLE));
      return id;
    },
    [],
  );

  const api = useMemo<ToastApi>(
    () => ({
      push,
      dismiss,
      success: (message, title) => push({ message, title, tone: "success" }),
      error: (message, title) => push({ message, title, tone: "error" }),
      info: (message, title) => push({ message, title, tone: "info" }),
    }),
    [dismiss, push],
  );

  useEffect(() => {
    pushExternal = push;
    return () => {
      pushExternal = null;
    };
  }, [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[80] flex flex-col items-end gap-2.5 p-4 sm:p-6"
        aria-live="polite"
        aria-relevant="additions"
      >
        {items.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
