import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-white hover:bg-accent-strong shadow-[0_8px_20px_rgba(47,107,255,0.28),0_1px_3px_rgba(48,38,28,0.08)]",
  secondary:
    "bg-surface text-ink border border-line shadow-[var(--shadow-xs)] hover:border-line-strong hover:bg-mist",
  ghost: "bg-transparent text-ink-soft hover:border-line hover:bg-mist hover:text-ink",
  danger: "bg-danger text-white hover:opacity-90",
};

const sizes: Record<Size, string> = {
  sm: "rounded-xl px-3.5 py-2 text-xs",
  md: "rounded-2xl px-5 py-2.5 text-sm",
  lg: "rounded-2xl px-6 py-3 text-sm",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading,
  disabled,
  children,
  ...props
}: Props) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <span className="sr-only">Please wait</span>
          <span aria-hidden="true">Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
