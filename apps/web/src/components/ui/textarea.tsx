import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
};

export function Textarea({ className, label, error, id, rows = 4, ...props }: Props) {
  const fieldId = id ?? props.name;
  return (
    <label className="grid min-w-0 gap-1.5 text-sm" htmlFor={fieldId}>
      <span className="font-semibold text-ink-soft">{label}</span>
      <textarea
        id={fieldId}
        rows={rows}
        className={cn(
          "w-full min-w-0 rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-ink shadow-[var(--shadow-xs)] outline-none transition placeholder:text-ink-muted hover:border-line-strong focus:border-accent focus:bg-surface focus:shadow-[var(--shadow-focus)]",
          error && "border-danger focus:border-danger focus:shadow-[0_0_0_4px_rgba(239,68,68,0.15)]",
          className,
        )}
        {...props}
      />
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </label>
  );
}
