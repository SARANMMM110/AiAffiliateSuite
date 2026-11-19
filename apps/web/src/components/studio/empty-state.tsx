import type { LucideIcon } from "lucide-react";
import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { DotGrid, HeroOrbit, MediaFrame } from "@/components/ui/ui-graphics";

type Props = {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: LucideIcon;
  className?: string;
  "data-testid"?: string;
};

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Sparkles,
  className,
  "data-testid": testId,
}: Props) {
  return (
    <Card
      className={cn(
        "relative flex flex-col items-center justify-center gap-4 overflow-hidden px-6 py-14 text-center sm:py-16",
        className,
      )}
      data-testid={testId}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(47,107,255,0.14),transparent_50%),linear-gradient(180deg,rgba(47,107,255,0.05),transparent_40%)]"
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 text-accent/20" aria-hidden>
        <DotGrid />
      </div>
      <div className="pointer-events-none absolute -right-6 top-4 h-28 w-40 text-accent/35 sm:h-32 sm:w-48" aria-hidden>
        <MediaFrame />
      </div>
      <div className="pointer-events-none absolute -left-8 bottom-2 h-28 w-40 text-accent/30" aria-hidden>
        <HeroOrbit />
      </div>

      <div className="relative grid h-24 w-24 place-items-center rounded-[28px] border border-accent/20 bg-gradient-to-br from-accent to-accent-strong text-white shadow-[0_16px_36px_rgba(47,107,255,0.3)]">
        <Icon className="h-9 w-9" strokeWidth={1.6} />
      </div>
      <div className="relative space-y-1.5">
        <h3 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{title}</h3>
        {description ? (
          <p className="mx-auto max-w-md truncate text-sm text-ink-soft">{description}</p>
        ) : null}
      </div>
      {action ? <div className="relative mt-1">{action}</div> : null}
    </Card>
  );
}
