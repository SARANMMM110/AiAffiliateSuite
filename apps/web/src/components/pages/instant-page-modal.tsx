import { useEffect } from "react";
import { Link2, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  productUrl: string;
  affiliateLink: string;
  loading?: boolean;
  creditCost?: number;
  error?: string | null;
  onClose: () => void;
  onProductUrlChange: (value: string) => void;
  onAffiliateLinkChange: (value: string) => void;
  onGenerate: () => void;
};

export function InstantPageModal({
  open,
  productUrl,
  affiliateLink,
  loading = false,
  creditCost = 2,
  error = null,
  onClose,
  onProductUrlChange,
  onAffiliateLinkChange,
  onGenerate,
}: Props) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const canGenerate = Boolean(productUrl.trim() && affiliateLink.trim()) && !loading;

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-ink/40 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="instant-page-modal-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="instant-page-title"
        data-testid="instant-page-modal"
        className="w-full max-w-[440px] overflow-hidden rounded-[28px] border border-line bg-surface text-ink shadow-[var(--shadow-shell)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line bg-paper/60 px-5 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-[0_8px_20px_rgba(47,107,255,0.28)]">
              <Sparkles className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h2
                id="instant-page-title"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                Instant Page
              </h2>
              <p className="mt-0.5 text-sm text-ink-soft">
                AI builds a full page from a product URL
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="rounded-xl p-1.5 text-ink-muted transition hover:bg-mist hover:text-ink"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-4 px-5 py-5">
          <label className="grid gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Product Page URL
            </span>
            <span className="relative block">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                value={productUrl}
                onChange={(e) => onProductUrlChange(e.target.value)}
                placeholder="https://example.com/product"
                data-testid="instant-product-url"
                autoFocus
                className="w-full rounded-xl border border-line bg-paper py-2.5 pl-10 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/20"
              />
            </span>
          </label>

          <label className="grid gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Affiliate Link
            </span>
            <span className="relative block">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                value={affiliateLink}
                onChange={(e) => onAffiliateLinkChange(e.target.value)}
                placeholder="https://your-affiliate-link.com"
                data-testid="instant-affiliate-link"
                className="w-full rounded-xl border border-line bg-paper py-2.5 pl-10 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/20"
              />
            </span>
          </label>

          <p className="text-sm leading-relaxed text-ink-soft">
            Paste any product page URL and your affiliate link. AI will write a
            headline and description, then assemble a complete page with your
            video, two call-to-action buttons, and a rating box. Uses{" "}
            {creditCost} credits.
          </p>

          {error ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            disabled={!canGenerate}
            data-testid="instant-generate"
            onClick={onGenerate}
            className={cn(
              "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(47,107,255,0.28)] transition",
              canGenerate
                ? "hover:bg-accent-strong"
                : "cursor-not-allowed opacity-50",
            )}
          >
            <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            {loading ? "Generating…" : "Generate Page"}
          </button>
        </div>
      </div>
    </div>
  );
}
