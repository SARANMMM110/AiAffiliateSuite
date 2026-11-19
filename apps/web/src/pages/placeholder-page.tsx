import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="grid gap-4">
      <Badge>Coming soon</Badge>
      <h2 className="font-display text-4xl text-ink">{title}</h2>
      <Card>
        <p className="text-ink-soft">{description}</p>
        <p className="mt-3 text-sm text-ink-soft">
          This route is reserved so Phase 1 navigation matches the product map
          without shipping unfinished behaviour.
        </p>
      </Card>
    </div>
  );
}
