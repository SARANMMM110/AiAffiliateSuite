import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { SparkMark } from "@/components/ui/ui-graphics";

type Props = {
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
  highlight?: boolean;
  icon?: LucideIcon;
};

export function MetricCard({ label, value, hint, className, highlight, icon: Icon }: Props) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden p-5",
        highlight &&
          "border-accent/30 bg-accent text-white shadow-[0_10px_28px_rgba(47,107,255,0.32),0_2px_8px_rgba(48,38,28,0.08)] hover:border-accent/40",
        className,
      )}
    >
      {highlight ? (
        <div className="pointer-events-none absolute -right-3 -top-3 h-24 w-24 text-white/30" aria-hidden>
          <SparkMark />
        </div>
      ) : (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/25 to-transparent"
          aria-hidden
        />
      )}

      <div className="relative flex items-start justify-between gap-3">
        <p className={cn("text-xs font-semibold", highlight ? "text-white/80" : "text-ink-muted")}>
          {label}
        </p>
        {Icon ? (
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-xl border",
              highlight
                ? "border-white/25 bg-white/15 text-white"
                : "border-line bg-mist text-accent",
            )}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
        ) : null}
      </div>
      <div
        className={cn(
          "relative mt-3 text-3xl font-bold tracking-tight tabular-nums",
          highlight ? "text-white" : "text-ink",
        )}
      >
        {value}
      </div>
      {hint ? (
        <p className={cn("relative mt-2 text-sm", highlight ? "text-white/75" : "text-ink-soft")}>
          {hint}
        </p>
      ) : null}
    </Card>
  );
}
