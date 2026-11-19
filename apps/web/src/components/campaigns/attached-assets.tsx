import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { assetConfig } from "@/lib/campaign-assets";
import type { CampaignAsset } from "@/services/campaigns";

export function AttachedAssets({
  assets,
  onDetach,
  detaching,
}: {
  assets: CampaignAsset[];
  onDetach?: (asset: CampaignAsset) => void;
  detaching?: boolean;
}) {
  if (assets.length === 0) {
    return (
      <p className="text-sm text-ink-soft" data-testid="attached-assets-empty">
        No assets linked yet.
      </p>
    );
  }
  return (
    <ul className="grid gap-2" data-testid="attached-assets">
      {assets.map((a) => {
        const cfg = assetConfig(a.kind);
        const href = a.resourceAvailable ? cfg.link(a.resourceId) : null;
        const title = a.resourceTitle ?? a.label ?? "Untitled asset";
        return (
          <li
            key={a.id}
            data-testid="attached-asset"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Badge className="bg-mist text-ink-soft">{cfg.singular}</Badge>
              {href ? (
                <Link to={href} className="truncate text-sm font-medium hover:underline">
                  {title}
                </Link>
              ) : (
                <span className="truncate text-sm font-medium">{title}</span>
              )}
              {!a.resourceAvailable ? (
                <span className="text-xs text-danger">Original was deleted</span>
              ) : href ? (
                <span className="hidden text-xs text-ink-soft sm:inline">
                  Open in {cfg.moduleLabel}
                </span>
              ) : null}
            </div>
            {onDetach ? (
              <Button variant="ghost" disabled={detaching} onClick={() => onDetach(a)}>
                Detach
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
