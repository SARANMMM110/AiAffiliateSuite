import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SectionTab = {
  id: string;
  label: string;
  "data-testid"?: string;
};

type Props = {
  tabs: SectionTab[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  "aria-label"?: string;
  "data-testid"?: string;
  trailing?: ReactNode;
};

export function SectionTabs({
  tabs,
  value,
  onChange,
  className,
  "aria-label": ariaLabel = "Sections",
  "data-testid": testId,
  trailing,
}: Props) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        data-testid={testId}
        className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-paper p-1 shadow-[var(--shadow-xs)]"
      >
        {tabs.map((tab) => {
          const selected = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={tab["data-testid"]}
              className={cn(
                "shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition",
                selected
                  ? "border-line bg-surface text-accent shadow-[var(--shadow-xs)]"
                  : "border-transparent text-ink-soft hover:bg-white/80 hover:text-ink",
              )}
              onClick={() => onChange(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {trailing}
    </div>
  );
}
