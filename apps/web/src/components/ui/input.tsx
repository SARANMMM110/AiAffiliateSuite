import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export const Input = forwardRef<HTMLInputElement, Props>(function Input(
  { className, label, error, id, ...props },
  ref,
) {
  const inputId = id ?? props.name;
  return (
    <label className="grid min-w-0 gap-1.5 text-sm" htmlFor={inputId}>
      <span className="font-semibold text-ink-soft">{label}</span>
      <input
        ref={ref}
        id={inputId}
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
});
