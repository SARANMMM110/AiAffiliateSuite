import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "default" | "quiet" | "inset";

const tones: Record<Tone, string> = {
  default:
    "border-line-strong/80 bg-surface shadow-[var(--shadow-card)] hover:border-line-strong hover:shadow-[var(--shadow-sm)]",
  quiet: "border-line-strong/70 bg-mist/80 shadow-none",
  inset: "border-line-strong/70 bg-paper shadow-none",
};

type Props = HTMLAttributes<HTMLDivElement> & {
  tone?: Tone;
  padding?: "sm" | "md" | "lg" | "none";
};

const paddings = {
  none: "p-0",
  sm: "p-4",
  md: "p-5",
  lg: "p-6 md:p-7",
};

export function Card({
  className,
  tone = "default",
  padding = "md",
  ...props
}: Props) {
  return (
    <div
      className={cn(
        "rounded-3xl border transition-[border-color,box-shadow] duration-200",
        tones[tone],
        paddings[padding],
        className,
      )}
      {...props}
    />
  );
}
