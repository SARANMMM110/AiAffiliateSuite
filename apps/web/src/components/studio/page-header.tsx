import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  titleAs?: "h1" | "h2";
};

export function PageHeader({
  title,
  description,
  actions,
  className,
  titleAs = "h2",
  eyebrow,
}: Props) {
  const TitleTag = titleAs;
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[28px] border border-line bg-gradient-to-br from-accent-soft/80 via-surface to-mist/60 px-5 py-5 shadow-[var(--shadow-xs)] sm:px-6",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-accent/10 blur-2xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-accent/5 blur-2xl"
        aria-hidden
      />
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              {eyebrow}
            </p>
          ) : null}
          <TitleTag className="text-2xl font-bold tracking-tight text-ink sm:text-[1.85rem]">
            {title}
          </TitleTag>
          {description ? (
            <p className="mt-1 truncate text-sm text-ink-soft">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
