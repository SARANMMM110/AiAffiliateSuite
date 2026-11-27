import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { BonusType } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { LoadingBlock } from "@/components/studio/loading-block";
import { Pagination } from "@/components/studio/pagination";
import { StatusBadge } from "@/components/studio/status-badge";
import {
  downloadBlob,
  safeFilename,
} from "@/components/thumbnails/thumbnail-export";
import { errMessage, formatDate, formatMoney, labelize } from "@/lib/format";
import { resolveApiUrl } from "@/services/api";
import * as bonusesApi from "@/services/bonuses";
import type { BonusSummary } from "@/services/bonuses";

export const BONUS_TYPES: BonusType[] = [
  "EBOOK",
  "CHECKLIST",
  "TEMPLATE",
  "GUIDE",
  "VIDEO",
  "AUDIO",
  "COURSE",
  "RESOURCE_COLLECTION",
  "OTHER",
];

export function BonusStudioPage() {
  return (
    <div className="grid gap-6" data-testid="bonus-studio">
      <BonusLibrary />
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function BonusLibrary() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const stats = useQuery({
    queryKey: ["bonuses", "stats"],
    queryFn: bonusesApi.getBonusStats,
  });

  const list = useQuery({
    queryKey: ["bonuses", "list", { page }],
    queryFn: () =>
      bonusesApi.listBonuses({
        sort: "updatedAt",
        order: "desc",
        page,
        pageSize: 12,
      }),
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ["bonuses"] });

  const createMutation = useMutation({
    mutationFn: () => bonusesApi.createBonus({ name: "Untitled Bonus" }),
    onSuccess: (bonus) => {
      refresh();
      navigate(`/app/bonuses/${bonus.id}`);
    },
    onError: (e) => setError(errMessage(e, "Could not create bonus")),
  });
  const duplicateMutation = useMutation({
    mutationFn: (id: string) => bonusesApi.duplicateBonus(id),
    onSuccess: refresh,
    onError: (e) => setError(errMessage(e, "Could not duplicate bonus")),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => bonusesApi.deleteBonus(id),
    onSuccess: (_result, id) => {
      qc.removeQueries({ queryKey: ["bonuses", "detail", id] });
      refresh();
    },
    onError: (e) => setError(errMessage(e, "Could not delete bonus")),
  });

  const items = list.data?.items ?? [];
  const isEmpty = Boolean(list.data && items.length === 0);
  const total = stats.isLoading ? "…" : (stats.data?.total ?? "—");

  return (
    <div className="grid gap-6">
      <section
        className="relative overflow-hidden rounded-[32px] border border-line bg-surface shadow-[var(--shadow-sm)]"
        data-testid="bonus-studio-hero"
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(47,107,255,0.16),transparent_42%),radial-gradient(ellipse_at_100%_100%,rgba(245,158,11,0.12),transparent_40%),linear-gradient(135deg,#fff 0%,#f7f4ef 55%,#eef3ff 100%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] bg-[linear-gradient(180deg,rgba(47,107,255,0.08),transparent_30%),repeating-linear-gradient(90deg,transparent,transparent_23px,rgba(47,107,255,0.05)_24px)] lg:block"
          aria-hidden
        />

        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,0.95fr)] lg:items-center lg:gap-10 lg:p-10">
          <div className="grid gap-6">
            <div className="grid gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                Bonuses
              </p>
              <h2 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                Bonus Studio
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-ink-soft">
                Build offer-ready bonus covers from a title and concept, a reference image, or a
                freeform prompt — then attach them to campaigns.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex items-baseline gap-2 rounded-2xl border border-line bg-surface/90 px-4 py-3 shadow-[var(--shadow-xs)]"
                data-testid="bonus-stats"
              >
                <span className="text-xs font-medium uppercase tracking-wide text-ink-soft">
                  Total
                </span>
                <span className="font-display text-3xl font-bold tabular-nums text-ink">
                  {total}
                </span>
              </div>
              <Button
                data-testid="bonus-create"
                onClick={() => createMutation.mutate()}
                loading={createMutation.isPending}
                className="h-12 px-5"
              >
                New bonus
              </Button>
            </div>

            {isEmpty ? (
              <div className="grid gap-2 border-t border-line/70 pt-5" data-testid="bonus-empty">
                <p className="text-sm font-semibold text-ink">No bonuses yet</p>
                <p className="max-w-md text-sm text-ink-soft">
                  Start with a title, concept, and optional reference — or jump in with a prompt.
                </p>
                <div className="pt-1">
                  <Button
                    variant="secondary"
                    data-testid="bonus-empty-create"
                    onClick={() => createMutation.mutate()}
                    loading={createMutation.isPending}
                  >
                    Create your first bonus
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end">
            <CoverShowcase />
          </div>
        </div>
      </section>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {list.isError ? (
        <Alert tone="error">{errMessage(list.error, "Could not load bonuses")}</Alert>
      ) : null}
      {list.isLoading ? <LoadingBlock label="Loading bonuses…" rows={2} /> : null}

      {!isEmpty ? (
        <div className="grid gap-4" data-testid="bonus-list">
          {items.map((bonus) => (
            <BonusRow
              key={bonus.id}
              bonus={bonus}
              onDuplicate={() => duplicateMutation.mutate(bonus.id)}
              onDelete={() => {
                if (confirm(`Delete "${bonus.name}"? This cannot be undone.`)) {
                  deleteMutation.mutate(bonus.id);
                }
              }}
            />
          ))}
        </div>
      ) : null}

      {list.data && !isEmpty ? (
        <Pagination
          page={list.data.page}
          totalPages={list.data.totalPages}
          total={list.data.total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}

function CoverShowcase() {
  return (
    <div className="relative" aria-hidden>
      <div className="absolute -left-3 top-8 hidden h-28 w-20 -rotate-6 rounded-2xl border border-line bg-gradient-to-br from-amber-200/80 to-orange-300/70 shadow-[var(--shadow-sm)] sm:block" />
      <div className="absolute -right-2 bottom-6 hidden h-24 w-16 rotate-8 rounded-2xl border border-line bg-gradient-to-br from-sky-200/90 to-accent/40 shadow-[var(--shadow-sm)] sm:block" />

      <div className="relative overflow-hidden rounded-[28px] border border-line bg-ink shadow-[var(--shadow-md)]">
        <div className="aspect-[16/10] bg-[linear-gradient(145deg,#1e3a8a_0%,#2f6bff_42%,#93c5fd_78%,#fde68a_100%)]">
          <div className="flex h-full flex-col justify-between p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />
                Cover preview
              </span>
              <span className="rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-medium text-white/90">
                16:9
              </span>
            </div>
            <div className="space-y-2">
              <p className="max-w-[14ch] font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
                Affiliate Launch Checklist
              </p>
              <p className="max-w-xs text-sm text-white/80">
                Title · concept · reference — or a single prompt
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-white/10 bg-ink px-5 py-3.5 text-sm text-white/75">
          <ImagePlus className="h-4 w-4 text-accent-warm" strokeWidth={1.8} />
          Generate, then publish to your offer stack
        </div>
      </div>
    </div>
  );
}

function BonusRow({
  bonus,
  onDuplicate,
  onDelete,
}: {
  bonus: BonusSummary;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

  async function downloadCover() {
    if (!bonus.coverImageUrl) {
      toast.error("This bonus has no cover image yet.", "Download");
      return;
    }
    setDownloading(true);
    try {
      const response = await fetch(resolveApiUrl(bonus.coverImageUrl), {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Could not download the bonus image.");
      }
      const blob = await response.blob();
      const ext =
        blob.type.includes("jpeg") || blob.type.includes("jpg")
          ? "jpg"
          : blob.type.includes("webp")
            ? "webp"
            : "png";
      downloadBlob(blob, safeFilename(bonus.name || "bonus-cover", ext));
      toast.success("Bonus image downloaded.", "Download");
    } catch (e) {
      toast.error(errMessage(e, "Download failed"), "Download");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Card
      className="flex flex-col gap-4 md:flex-row md:items-center"
      data-testid="bonus-row"
    >
      <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-mist">
        {bonus.coverImageUrl ? (
          <img
            src={resolveApiUrl(bonus.coverImageUrl)}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-wide text-ink-soft">
            No cover
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/app/bonuses/${bonus.id}`}
            className="font-semibold text-ink hover:underline"
          >
            {bonus.name}
          </Link>
          <StatusBadge status={bonus.status} />
          <Badge className="bg-mist text-ink-soft">{labelize(bonus.bonusType)}</Badge>
        </div>
        {bonus.shortDescription ? (
          <p className="mt-1 line-clamp-1 text-sm text-ink-soft">
            {bonus.shortDescription}
          </p>
        ) : null}
        <p className="mt-1 text-xs text-ink-soft">
          {bonus.bonusValue !== null ? `Value ${formatMoney(bonus.bonusValue)} · ` : ""}
          {bonus.resourceCount} resource{bonus.resourceCount === 1 ? "" : "s"} ·{" "}
          {bonus.campaignCount} campaign{bonus.campaignCount === 1 ? "" : "s"} · updated{" "}
          {formatDate(bonus.updatedAt)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to={`/app/bonuses/${bonus.id}`}>
          <Button variant="secondary">Open</Button>
        </Link>
        <Button
          variant="secondary"
          data-testid="bonus-row-download"
          disabled={!bonus.coverImageUrl || downloading}
          loading={downloading}
          onClick={() => void downloadCover()}
        >
          Download
        </Button>
        <Button variant="ghost" onClick={onDuplicate}>
          Duplicate
        </Button>
        <Button variant="danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </Card>
  );
}
