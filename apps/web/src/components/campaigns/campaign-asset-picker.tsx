import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { CampaignAssetKind } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PICKABLE_KINDS } from "@/lib/campaign-assets";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import * as campaignsApi from "@/services/campaigns";
import type { CampaignAsset } from "@/services/campaigns";

/**
 * Links existing resources (pages, emails, videos, thumbnails, bonuses, bundles,
 * writings) to a campaign through the attach/detach API. Nothing is duplicated.
 */
export function CampaignAssetPicker({
  campaignId,
  assets,
  onChanged,
}: {
  campaignId: string;
  assets: CampaignAsset[];
  onChanged: () => void;
}) {
  const [kind, setKind] = useState<CampaignAssetKind>("LANDING_PAGE");
  const [error, setError] = useState<string | null>(null);
  const config = PICKABLE_KINDS.find((k) => k.kind === kind)!;

  const items = useQuery({
    queryKey: ["campaign-picker", kind],
    queryFn: () => config.load!(),
  });

  const attach = useMutation({
    mutationFn: (input: { resourceId: string; title: string }) =>
      campaignsApi.attachCampaignAsset(campaignId, {
        kind,
        resourceId: input.resourceId,
        label: input.title.slice(0, 200),
      }),
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (e) => setError(errMessage(e, "Could not attach resource")),
  });

  const detach = useMutation({
    mutationFn: (assetId: string) => campaignsApi.detachCampaignAsset(campaignId, assetId),
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (e) => setError(errMessage(e, "Could not detach resource")),
  });

  const attachedFor = (resourceId: string) =>
    assets.find((a) => a.kind === kind && a.resourceId === resourceId);
  const countFor = (k: CampaignAssetKind) => assets.filter((a) => a.kind === k).length;

  return (
    <div className="grid gap-4" data-testid="campaign-asset-picker">
      <div className="flex flex-wrap gap-2" role="tablist">
        {PICKABLE_KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            role="tab"
            aria-selected={kind === k.kind}
            data-testid={`asset-kind-${k.kind}`}
            onClick={() => {
              setKind(k.kind);
              setError(null);
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition",
              kind === k.kind
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-ink-soft hover:bg-mist",
            )}
          >
            {k.label}
            {countFor(k.kind) > 0 ? ` (${countFor(k.kind)})` : ""}
          </button>
        ))}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {items.isLoading ? <p className="text-sm text-ink-soft">Loading {config.label.toLowerCase()}…</p> : null}
      {items.isError ? (
        <Alert tone="error">{errMessage(items.error, `Could not load ${config.label.toLowerCase()}`)}</Alert>
      ) : null}

      {items.data && items.data.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-ink-soft" data-testid="asset-picker-empty">
          You have no {config.label.toLowerCase()} yet. Create one in {config.moduleLabel} first, then
          link it here.
        </p>
      ) : null}

      <ul className="grid gap-2">
        {items.data?.map((item) => {
          const linked = attachedFor(item.id);
          return (
            <li
              key={item.id}
              data-testid="asset-picker-item"
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.title}</p>
                {item.subtitle ? (
                  <p className="truncate text-xs text-ink-soft">{item.subtitle}</p>
                ) : null}
              </div>
              {linked ? (
                <Button
                  variant="secondary"
                  disabled={detach.isPending}
                  onClick={() => detach.mutate(linked.id)}
                >
                  Detach
                </Button>
              ) : (
                <Button
                  disabled={attach.isPending}
                  onClick={() => attach.mutate({ resourceId: item.id, title: item.title })}
                >
                  Attach
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
