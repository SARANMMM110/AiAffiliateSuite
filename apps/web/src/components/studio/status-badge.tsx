import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  PUBLISHED: "bg-ok/10 text-ok",
  ACTIVE: "bg-ok/10 text-ok",
  COMPLETED: "bg-accent-soft text-accent-strong",
  DRAFT: "bg-mist text-ink-soft border border-line",
  PAUSED: "bg-warn/10 text-warn",
  ARCHIVED: "bg-ink/10 text-ink-soft",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <Badge
      data-testid="status-badge"
      className={cn(tones[status] ?? "bg-mist text-ink-soft", className)}
    >
      {status}
    </Badge>
  );
}
