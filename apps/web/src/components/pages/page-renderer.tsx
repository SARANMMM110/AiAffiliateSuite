import {
  useEffect,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
} from "react";
import type { PageDocument, PageElement } from "@aas/shared";
import { cn } from "@/lib/utils";

function styleFromElement(el: PageElement): CSSProperties {
  return {
    marginTop: el.style.marginTop,
    marginBottom: el.style.marginBottom,
    padding: el.style.padding,
    textAlign: el.style.textAlign,
    backgroundColor: el.style.backgroundColor,
    color: el.style.color,
    borderRadius: el.style.borderRadius,
    fontSize: el.style.fontSize,
    fontWeight: el.style.fontWeight,
    width: el.style.widthPercent ? `${el.style.widthPercent}%` : undefined,
    maxWidth: "100%",
  };
}

function OptInBlock({
  style,
  heading,
  buttonLabel,
  placeholder,
  successMessage,
  consentLabel,
  formPublicKey,
  enableSubmit,
}: {
  style: CSSProperties;
  heading: string;
  buttonLabel: string;
  placeholder: string;
  successMessage: string;
  consentLabel: string;
  formPublicKey?: string;
  enableSubmit?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);
  const canSubmit = Boolean(enableSubmit && formPublicKey?.trim());
  const align =
    style.textAlign === "right"
      ? "right"
      : style.textAlign === "left"
        ? "left"
        : "center";
  const consentAlignClass =
    align === "right"
      ? "justify-end text-right"
      : align === "left"
        ? "justify-start text-left"
        : "justify-center text-center";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || !formPublicKey) return;
    setStatus("loading");
    setMessage(null);
    try {
      const API_BASE = import.meta.env.VITE_API_URL ?? "";
      const res = await fetch(
        `${API_BASE}/api/public/email/subscribe/${encodeURIComponent(formPublicKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ email, consent }),
        },
      );
      const payload = (await res.json()) as {
        success: boolean;
        data?: { message?: string };
        error?: { message?: string };
      };
      if (!payload.success) {
        throw new Error(payload.error?.message ?? "Subscription failed");
      }
      setStatus("ok");
      setMessage(payload.data?.message ?? successMessage);
      setEmail("");
      setConsent(false);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Subscription failed");
    }
  }

  const stackAlign =
    align === "right"
      ? "ml-auto mr-0"
      : align === "left"
        ? "ml-0 mr-auto"
        : "mx-auto";

  const fields = (
    <div
      className={cn(
        "mt-4 flex w-full max-w-md flex-col gap-2 sm:flex-row sm:items-stretch",
        stackAlign,
      )}
    >
      <input
        type="email"
        disabled={!canSubmit}
        required={canSubmit}
        value={canSubmit ? email : undefined}
        onChange={
          canSubmit ? (e) => setEmail(e.target.value) : undefined
        }
        placeholder={placeholder}
        className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:bg-mist disabled:opacity-80"
        autoComplete="email"
        data-testid={canSubmit ? "public-optin-email" : undefined}
      />
      <button
        type={canSubmit ? "submit" : "button"}
        disabled={!canSubmit || status === "loading"}
        className="shrink-0 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-70"
        data-testid={canSubmit ? "public-optin-submit" : undefined}
      >
        {canSubmit && status === "loading" ? "Submitting…" : buttonLabel}
      </button>
    </div>
  );

  const body = (
    <>
      <h3 className="w-full text-base font-semibold text-ink sm:text-lg">
        {heading}
      </h3>
      {fields}
      {canSubmit ? (
        <label
          className={cn(
            "mt-3 flex w-full max-w-md items-start gap-2 text-xs text-ink-soft",
            stackAlign,
            consentAlignClass,
          )}
        >
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 shrink-0"
            required
            data-testid="public-optin-consent"
          />
          <span className="text-left">{consentLabel}</span>
        </label>
      ) : (
        <p
          className={cn(
            "mt-3 w-full max-w-md text-xs text-ink-soft",
            stackAlign,
          )}
        >
          {enableSubmit
            ? "Connect a Subscription Form public key in the page builder to enable capture."
            : "Opt-in preview — submissions are disabled in the builder."}
        </p>
      )}
      {message ? (
        <p
          data-testid={
            status === "error" ? "public-optin-error" : "public-optin-success"
          }
          className={cn(
            "mt-2 w-full max-w-md text-xs",
            stackAlign,
            status === "error" ? "text-danger" : "text-ok",
          )}
        >
          {message}
        </p>
      ) : null}
    </>
  );

  const shellClass = "block w-full rounded-2xl border border-line p-5";

  if (!canSubmit) {
    return (
      <div style={style} className={shellClass}>
        {body}
      </div>
    );
  }

  return (
    <form
      style={style}
      className={shellClass}
      data-testid="public-optin-form"
      onSubmit={(e) => void onSubmit(e)}
    >
      {body}
    </form>
  );
}

function CountdownView({
  label,
  endsAt,
  style,
}: {
  label: string;
  endsAt?: string;
  style: CSSProperties;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const endMs = endsAt ? Date.parse(endsAt) : NaN;
  const remaining = Number.isFinite(endMs) ? Math.max(0, endMs - now) : null;
  const parts =
    remaining == null
      ? null
      : {
          days: Math.floor(remaining / 86_400_000),
          hours: Math.floor((remaining % 86_400_000) / 3_600_000),
          minutes: Math.floor((remaining % 3_600_000) / 60_000),
          seconds: Math.floor((remaining % 60_000) / 1000),
        };

  return (
    <div
      style={style}
      className="rounded-2xl border border-line bg-mist/70 p-4"
      data-testid="countdown"
    >
      <p className="text-xs uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      {parts ? (
        <p className="mt-2 font-semibold tabular-nums" data-testid="countdown-value">
          {parts.days}d {parts.hours}h {parts.minutes}m {parts.seconds}s
          {remaining === 0 ? " · ended" : ""}
        </p>
      ) : (
        <p className="mt-1 text-sm text-ink-soft">Set an end time</p>
      )}
    </div>
  );
}

function ElementView({
  el,
  enableOptInSubmit,
}: {
  el: PageElement;
  enableOptInSubmit?: boolean;
}) {
  const style = styleFromElement(el);

  switch (el.type) {
    case "image":
      return el.props.src ? (
        <div style={style}>
          <img
            src={el.props.src}
            alt={el.props.alt}
            className="mx-auto max-h-80 rounded-2xl object-cover"
          />
        </div>
      ) : (
        <div
          style={style}
          className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft"
        >
          Image placeholder — add a source URL
        </div>
      );
    case "text": {
      const Tag =
        el.props.variant === "heading"
          ? "h1"
          : el.props.variant === "subheading"
            ? "h2"
            : "p";
      return (
        <Tag style={style} className="whitespace-pre-wrap">
          {el.props.content || "Empty text"}
        </Tag>
      );
    }
    case "button": {
      const variant = el.props.variant ?? "primary";
      return (
        <div style={style}>
          <a
            href={el.props.href}
            target={el.props.openInNewTab ? "_blank" : undefined}
            rel="noreferrer"
            className={cn(
              "inline-flex rounded-full px-5 py-2.5 text-sm font-semibold transition",
              variant === "primary" && "bg-accent text-white shadow-[var(--shadow-sm)]",
              variant === "secondary" &&
                "border border-line bg-surface text-ink hover:bg-mist",
              variant === "ghost" && "bg-accent-soft text-accent-strong",
            )}
            onClick={(e) => e.preventDefault()}
          >
            {el.props.label}
          </a>
        </div>
      );
    }
    case "countdown":
      return (
        <CountdownView
          label={el.props.label}
          endsAt={el.props.endsAt}
          style={style}
        />
      );
    case "rating":
      return (
        <div style={style} className="text-sm">
          <strong>
            {el.props.score}/{el.props.max}
          </strong>{" "}
          · {el.props.label}
          {el.props.reviewCount ? ` · ${el.props.reviewCount} reviews` : ""}
        </div>
      );
    case "video":
      return el.props.src ? (
        <div style={style}>
          <video
            controls
            playsInline
            poster={el.props.poster}
            src={el.props.src}
            className="w-full rounded-2xl"
          />
        </div>
      ) : (
        <div
          style={style}
          className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft"
        >
          Video placeholder — add a source URL
        </div>
      );
    case "bonus":
      return (
        <div style={style} className="rounded-2xl border border-line p-4 shadow-[var(--shadow-xs)]">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold text-ink">{el.props.title}</h3>
            {el.props.valueLabel ? (
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                {el.props.valueLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-ink-soft">{el.props.description}</p>
          {el.props.imageSrc ? (
            <img
              src={el.props.imageSrc}
              alt=""
              className="mt-3 max-h-40 rounded-xl object-cover"
            />
          ) : null}
        </div>
      );
    case "spacer":
      return <div style={{ ...style, height: el.props.height }} aria-hidden />;
    case "divider":
      return (
        <div style={style} className="flex items-center gap-3 py-1">
          <span className="h-px flex-1 bg-line" />
          {el.props.label ? (
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {el.props.label}
            </span>
          ) : null}
          <span className="h-px flex-1 bg-line" />
        </div>
      );
    case "testimonial":
      return (
        <figure
          style={style}
          className="rounded-2xl border border-line bg-surface-elevated p-5 shadow-[var(--shadow-xs)]"
        >
          <blockquote className="text-base leading-relaxed text-ink">
            “{el.props.quote}”
          </blockquote>
          <figcaption className="mt-4 flex items-center gap-3">
            {el.props.avatarSrc ? (
              <img
                src={el.props.avatarSrc}
                alt=""
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                {(el.props.author || "A").slice(0, 1)}
              </span>
            )}
            <span>
              <span className="block text-sm font-semibold text-ink">
                {el.props.author}
              </span>
              <span className="block text-xs text-ink-muted">{el.props.role}</span>
            </span>
          </figcaption>
        </figure>
      );
    case "features":
      return (
        <div style={style}>
          {el.props.title ? (
            <h3 className="mb-3 text-lg font-semibold text-ink">{el.props.title}</h3>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {el.props.items.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="rounded-2xl border border-line bg-mist/50 p-4"
              >
                <p className="font-semibold text-ink">{item.title}</p>
                {item.description ? (
                  <p className="mt-1 text-sm text-ink-soft">{item.description}</p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      );
    case "faq":
      return (
        <div style={style} className="grid gap-3">
          {el.props.title ? (
            <h3 className="text-lg font-semibold text-ink">{el.props.title}</h3>
          ) : null}
          {el.props.items.map((item, idx) => (
            <details
              key={`${item.question}-${idx}`}
              className="rounded-2xl border border-line bg-surface p-4 open:shadow-[var(--shadow-xs)]"
            >
              <summary className="cursor-pointer list-none font-semibold text-ink">
                {item.question}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      );
    case "guarantee":
      return (
        <div
          style={style}
          className="rounded-2xl border border-ok/20 bg-ok-soft/60 p-5 text-center shadow-[var(--shadow-xs)]"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ok">
            Guarantee
          </p>
          <h3 className="mt-1 text-lg font-semibold text-ink">{el.props.title}</h3>
          <p className="mt-2 text-sm text-ink-soft">{el.props.description}</p>
        </div>
      );
    case "optin":
      return (
        <OptInBlock
          style={style}
          heading={el.props.heading}
          buttonLabel={el.props.buttonLabel}
          placeholder={el.props.placeholder}
          successMessage={el.props.successMessage}
          consentLabel={el.props.consentLabel ?? "I agree to receive marketing emails"}
          formPublicKey={el.props.formPublicKey}
          enableSubmit={enableOptInSubmit}
        />
      );
    case "html":
      return (
        <div
          style={style}
          className="prose prose-sm max-w-none"
          dangerouslySetInnerHTML={{ __html: el.props.html }}
        />
      );
    default:
      return null;
  }
}

export function PageRenderer({
  document,
  className,
  selectedId,
  onSelect,
  interactive = false,
  enableOptInSubmit = false,
  emptyLabel = "Canvas is empty",
  emptyHint = "Drag elements from the left panel to get started.",
  dropIndex = null,
  onCanvasDragOver,
  onCanvasDrop,
  onElementDragStart,
  onElementDragOver,
  onElementDragEnd,
}: {
  document: PageDocument;
  className?: string;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  interactive?: boolean;
  /** When true, opt-in blocks with formPublicKey submit to the public email API. */
  enableOptInSubmit?: boolean;
  emptyLabel?: string;
  emptyHint?: string;
  /** Highlight insert line while dragging (0 = before first, length = after last). */
  dropIndex?: number | null;
  onCanvasDragOver?: (e: DragEvent) => void;
  onCanvasDrop?: (e: DragEvent) => void;
  onElementDragStart?: (e: DragEvent, id: string) => void;
  onElementDragOver?: (e: DragEvent, index: number) => void;
  onElementDragEnd?: () => void;
}) {
  const sorted = [...document.elements].sort((a, b) => a.order - b.order);
  const settings = document.settings;
  const bgUrl = settings.backgroundUrl?.trim() ?? "";
  const overlay = Math.min(100, Math.max(0, settings.overlayOpacity ?? 0)) / 100;

  return (
    <div
      className={cn("relative min-h-[320px] overflow-hidden p-4 sm:p-6", className)}
      style={{ background: settings.backgroundColor }}
      data-testid="page-renderer"
      onDragOver={interactive ? onCanvasDragOver : undefined}
      onDrop={interactive ? onCanvasDrop : undefined}
    >
      {bgUrl ? (
        <>
          <iframe
            title="Page background"
            src={bgUrl}
            className="pointer-events-none absolute inset-0 h-full w-full border-0 opacity-80"
            sandbox=""
            aria-hidden
          />
          <div
            className="absolute inset-0"
            style={{ background: `rgba(0,0,0,${overlay})` }}
            aria-hidden
          />
        </>
      ) : null}

      <div
        className="relative z-[1] mx-auto transition-[max-width] duration-200"
        style={{
          maxWidth: settings.containerMaxWidth,
          background: settings.containerBackground,
          padding: settings.containerPadding,
          borderRadius: settings.containerRadius,
          borderStyle: "solid",
          borderWidth: settings.borderThickness ?? 0,
          borderColor: settings.borderColor ?? "#ffffff",
        }}
      >
        {settings.customCss?.trim() ? (
          <style data-testid="page-custom-css">{settings.customCss}</style>
        ) : null}
        {settings.heroBadge || settings.eyebrow ? (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
            {settings.eyebrow ? (
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                {settings.eyebrow}
              </span>
            ) : null}
            {settings.heroBadge ? (
              <span className="rounded-full border border-accent/20 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                {settings.heroBadge}
              </span>
            ) : null}
          </div>
        ) : null}
        {sorted.length === 0 ? (
          <div
            className={cn(
              "grid place-items-center rounded-2xl border border-dashed px-6 py-16 text-center transition",
              dropIndex != null
                ? "border-accent bg-accent-soft/40"
                : "border-line bg-mist/40",
            )}
            data-testid="page-empty-state"
          >
            <div className="grid max-w-xs gap-2">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-lg font-semibold text-accent">
                +
              </span>
              <p className="text-sm font-semibold text-ink">{emptyLabel}</p>
              <p className="text-xs text-ink-soft">{emptyHint}</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-1">
            {sorted.map((el, index) => {
              const selected = selectedId === el.id;
              const content = (
                <ElementView
                  key={el.id}
                  el={el}
                  enableOptInSubmit={enableOptInSubmit}
                />
              );
              if (!interactive) {
                return <div key={el.id}>{content}</div>;
              }
              return (
                <div key={el.id} className="relative">
                  {dropIndex === index ? (
                    <div
                      className="pointer-events-none absolute -top-0.5 left-2 right-2 z-10 h-1 rounded-full bg-accent"
                      data-testid="drop-indicator"
                    />
                  ) : null}
                  <div
                    role="button"
                    tabIndex={0}
                    draggable
                    data-testid={`canvas-element-${el.type}`}
                    data-selected={selected ? "true" : "false"}
                    className={cn(
                      "cursor-grab rounded-2xl outline-offset-2 transition active:cursor-grabbing",
                      selected
                        ? "outline outline-2 outline-accent"
                        : "hover:outline hover:outline-1 hover:outline-line",
                    )}
                    onDragStart={(e) => onElementDragStart?.(e, el.id)}
                    onDragOver={(e) => onElementDragOver?.(e, index)}
                    onDragEnd={() => onElementDragEnd?.()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect?.(el.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect?.(el.id);
                      }
                    }}
                  >
                    {content}
                  </div>
                </div>
              );
            })}
            {dropIndex === sorted.length ? (
              <div
                className="mx-2 h-1 rounded-full bg-accent"
                data-testid="drop-indicator"
              />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
