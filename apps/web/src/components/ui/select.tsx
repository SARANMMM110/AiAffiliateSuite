import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
};

export function Select({ className, label, options, id, ...props }: Props) {
  const selectId = id ?? props.name;
  return (
    <label className="grid gap-1.5 text-sm" htmlFor={selectId}>
      <span className="font-semibold text-ink-soft">{label}</span>
      <select
        id={selectId}
        className={cn(
          "rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-ink shadow-[var(--shadow-xs)] outline-none transition hover:border-line-strong focus:border-accent focus:bg-surface focus:shadow-[var(--shadow-focus)]",
          className,
        )}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
