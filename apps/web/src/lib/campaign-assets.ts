import type { CampaignAssetKind } from "@aas/shared";
import { emailApi } from "@/services/email";
import * as bonusesApi from "@/services/bonuses";
import * as pagesApi from "@/services/pages";
import * as thumbnailsApi from "@/services/thumbnails";
import * as videosApi from "@/services/videos";
import * as writesApi from "@/services/writes";

export type PickerItem = { id: string; title: string; subtitle?: string };

export type AssetKindConfig = {
  kind: CampaignAssetKind;
  label: string;
  singular: string;
  /** App route of the original module for this resource. */
  link: (resourceId: string) => string | null;
  /** Module name shown next to the link. */
  moduleLabel: string;
  load?: () => Promise<PickerItem[]>;
};

export const ASSET_KINDS: AssetKindConfig[] = [
  {
    kind: "LANDING_PAGE",
    label: "Landing pages",
    singular: "Landing page",
    moduleLabel: "Pages",
    link: (id) => `/app/pages/${id}`,
    load: async () =>
      (await pagesApi.listPages()).items.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.status,
      })),
  },
  {
    kind: "EMAIL_TEMPLATE",
    label: "Email templates",
    singular: "Email template",
    moduleLabel: "Email Studio",
    link: () => "/app/email",
    load: async () =>
      (await emailApi.listTemplates()).items.map((t) => ({
        id: t.id,
        title: t.name,
        subtitle: t.subject,
      })),
  },
  {
    kind: "EMAIL_CAMPAIGN",
    label: "Email broadcasts",
    singular: "Email broadcast",
    moduleLabel: "Email Studio",
    link: () => "/app/email",
    load: async () =>
      (await emailApi.listCampaigns()).items.map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: c.status,
      })),
  },
  {
    kind: "VIDEO_PROJECT",
    label: "Videos",
    singular: "Video",
    moduleLabel: "Videos",
    link: (id) => `/app/videos/${id}`,
    load: async () =>
      (await videosApi.listVideos()).items.map((v) => ({
        id: v.id,
        title: v.title,
        subtitle: v.status,
      })),
  },
  {
    kind: "THUMBNAIL",
    label: "Thumbnails",
    singular: "Thumbnail",
    moduleLabel: "Thumbnail Studio",
    link: (id) => `/app/thumbnails/${id}`,
    load: async () =>
      (await thumbnailsApi.listThumbnails({ pageSize: 100 })).items.map((t) => ({
        id: t.id,
        title: t.name,
        subtitle: t.status,
      })),
  },
  {
    kind: "BONUS",
    label: "Bonuses",
    singular: "Bonus",
    moduleLabel: "Bonus Studio",
    link: (id) => `/app/bonuses/${id}`,
    load: async () =>
      (await bonusesApi.listBonuses({ pageSize: 100 })).items.map((b) => ({
        id: b.id,
        title: b.name,
        subtitle: b.status,
      })),
  },
  {
    kind: "BONUS_BUNDLE",
    label: "Bonus bundles",
    singular: "Bonus bundle",
    moduleLabel: "Bonus Studio",
    link: (id) => `/app/bonuses/bundles/${id}`,
    load: async () =>
      (await bonusesApi.listBundles()).map((b) => ({
        id: b.id,
        title: b.name,
        subtitle: `${b.bonusCount} bonus${b.bonusCount === 1 ? "" : "es"}`,
      })),
  },
  {
    kind: "WRITE",
    label: "Writings",
    singular: "Writing",
    moduleLabel: "Write",
    link: () => "/app/write",
    load: async () =>
      (await writesApi.listWritings()).items.map((w) => ({
        id: w.id,
        title: w.title,
        subtitle: w.kind,
      })),
  },
  {
    kind: "MEDIA",
    label: "Media",
    singular: "Media file",
    moduleLabel: "Media",
    link: () => null,
  },
];

export function assetConfig(kind: CampaignAssetKind): AssetKindConfig {
  return ASSET_KINDS.find((k) => k.kind === kind) ?? ASSET_KINDS[ASSET_KINDS.length - 1]!;
}

/** Kinds that can be picked from existing modules. */
export const PICKABLE_KINDS = ASSET_KINDS.filter((k) => k.load);
