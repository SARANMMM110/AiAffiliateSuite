import { cn } from "@/lib/utils";

type Props = {
  label?: string;
  className?: string;
  rows?: number;
};

export function LoadingBlock({ label = "Loading…", className, rows = 3 }: Props) {
  return (
    <div className={cn("grid gap-3", className)} role="status" aria-live="polite">
      <p className="text-sm text-ink-soft">{label}</p>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 animate-pulse rounded-2xl border border-line/60 bg-mist/80"
          style={{ animationDelay: `${i * 80}ms` }}
        />
      ))}
    </div>
  );
}
