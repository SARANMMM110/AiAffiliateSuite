import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ThumbnailDesign } from "@aas/shared";
import { cn } from "@/lib/utils";
import { resolveApiUrl } from "@/services/api";
import * as thumbnailsApi from "@/services/thumbnails";
import type { ThumbnailSummary } from "@/services/thumbnails";
import { ThumbnailSvg } from "./thumbnail-canvas";

function Frame({
  width,
  height,
  className,
  children,
}: {
  width: number;
  height: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-xl border border-line bg-mist",
        className,
      )}
    >
      <div
        className="h-full max-w-full"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {children}
      </div>
    </div>
  );
}

/** Mini SVG render of an in-memory design (templates, loaded designs). */
export function DesignPreview({
  design,
  className,
}: {
  design: ThumbnailDesign;
  className?: string;
}) {
  return (
    <Frame width={design.width} height={design.height} className={className}>
      <ThumbnailSvg design={design} contain />
    </Frame>
  );
}

/**
 * Library preview: the exported/preview image when present, otherwise a mini SVG
 * rendered from the saved design (fetched lazily because list rows omit designJson).
 */
export function ThumbnailPreview({
  thumbnail,
  className,
}: {
  thumbnail: ThumbnailSummary;
  className?: string;
}) {
  const imageUrl = thumbnail.previewUrl ?? thumbnail.exportUrl;
  const detail = useQuery({
    queryKey: ["thumbnails", "detail", thumbnail.id],
    queryFn: () => thumbnailsApi.getThumbnail(thumbnail.id),
    enabled: !imageUrl,
    staleTime: 60_000,
  });

  return (
    <Frame width={thumbnail.width} height={thumbnail.height} className={className}>
      {imageUrl ? (
        <img
          src={resolveApiUrl(imageUrl)}
          alt={thumbnail.name}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      ) : detail.data ? (
        <ThumbnailSvg design={detail.data.design} contain />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[10px] uppercase tracking-wide text-ink-soft">
          {detail.isError ? "No preview" : "Loading…"}
        </div>
      )}
    </Frame>
  );
}
