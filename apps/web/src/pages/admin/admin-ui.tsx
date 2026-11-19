import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
          {eyebrow}
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          {title}
        </h2>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminPanel({
  children,
  className,
  padding = true,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  padding?: boolean;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[24px] border border-line bg-surface shadow-[var(--shadow-xs)]",
        padding && "p-5 sm:p-6",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function AdminMetric({
  label,
  value,
  hint,
  testId,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className="relative overflow-hidden rounded-[22px] border border-line bg-gradient-to-br from-white to-[#f8fafc] p-5 shadow-[var(--shadow-xs)]"
    >
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#2f6bff]/10 blur-2xl"
        aria-hidden
      />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {label}
      </p>
      <p className="relative mt-3 text-3xl font-semibold tabular-nums tracking-tight text-ink">
        {value}
      </p>
      {hint ? <p className="relative mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export const adminFieldClass =
  "w-full rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-muted hover:border-line-strong focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/20";

export const adminLabelClass =
  "grid gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted";

/** Secondary action styling on warm admin surfaces */
export const adminGhostBtnClass =
  "border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink";
