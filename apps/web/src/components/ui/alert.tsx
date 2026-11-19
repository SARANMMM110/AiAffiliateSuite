import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "error" | "success" | "info";

const tones: Record<Tone, string> = {
  error: "border-danger/20 bg-danger/5 text-danger",
  success: "border-ok/20 bg-ok/5 text-ok",
  info: "border-accent/20 bg-accent-soft text-accent-strong",
};

export function Alert({
  tone = "info",
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) {
  return (
    <div
      role="alert"
      className={cn("rounded-2xl border px-4 py-3 text-sm", tones[tone], className)}
      {...props}
    />
  );
}
