import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import type { CampaignStatus } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/studio/empty-state";
import { LoadingBlock } from "@/components/studio/loading-block";
import { PageHeader } from "@/components/studio/page-header";
import { Pagination } from "@/components/studio/pagination";
import { SectionTabs } from "@/components/studio/section-tabs";
import { StatusBadge } from "@/components/studio/status-badge";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errMessage, formatDate } from "@/lib/format";
import * as campaignsApi from "@/services/campaigns";

const STATUS_TABS: Array<{ value: "" | CampaignStatus; label: string }> = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "ACTIVE", label: "Active" },
  { value: "PAUSED", label: "Paused" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ARCHIVED", label: "Archived" },
];

const SORT_OPTIONS = [
  { value: "updatedAt:desc", label: "Recently updated" },
  { value: "createdAt:desc", label: "Newest" },
  { value: "name:asc", label: "Name A–Z" },
  { value: "name:desc", label: "Name Z–A" },
  { value: "startDate:desc", label: "Start date (latest)" },
  { value: "startDate:asc", label: "Start date (earliest)" },
];

export function CampaignStudioPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"" | CampaignStatus>("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("updatedAt:desc");
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search.trim());
  const [sort, order] = sortKey.split(":") as [
    "updatedAt" | "createdAt" | "name" | "startDate",
    "asc" | "desc",
  ];

  const list = useQuery({
    queryKey: ["campaigns", "list", { q, status, sort, order, page }],
    queryFn: () =>
      campaignsApi.listCampaigns({
        q: q || undefined,
        status,
        sort,
        order,
        page,
        pageSize: 12,
      }),
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ["campaigns"] });

  const duplicate = useMutation({
    mutationFn: (id: string) => campaignsApi.duplicateCampaign(id),
    onSuccess: refresh,
    onError: (e) => setError(errMessage(e, "Could not duplicate campaign")),
  });
  const remove = useMutation({
    mutationFn: (id: string) => campaignsApi.deleteCampaign(id),
    onSuccess: refresh,
    onError: (e) => setError(errMessage(e, "Could not delete campaign")),
  });

  const items = list.data?.items ?? [];
  const filtered = Boolean(q || status);

  return (
    <div className="grid gap-6" data-testid="campaign-studio">
      <PageHeader
        eyebrow="Campaigns"
        title="Campaign Studio"
        titleAs="h2"
        description="Organise offers and campaign assets."
        actions={
          <Button data-testid="campaign-create" onClick={() => navigate("/app/campaigns/new")}>
            New campaign
          </Button>
        }
      />

      {error ? <Alert tone="error">{error}</Alert> : null}

      <SectionTabs
        aria-label="Campaign status"
        data-testid="campaign-status-tabs"
        value={status}
        onChange={(id) => {
          setStatus(id as "" | CampaignStatus);
          setPage(1);
        }}
        tabs={STATUS_TABS.map((t) => ({
          id: t.value,
          label: t.label,
          "data-testid": `campaign-tab-${t.value || "ALL"}`,
        }))}
      />

      <Card tone="quiet" padding="sm" className="grid gap-4 md:grid-cols-2">
        <Input
          label="Search"
          data-testid="campaign-search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Name, product, vendor, niche"
        />
        <Select
          label="Sort"
          data-testid="campaign-sort"
          value={sortKey}
          options={SORT_OPTIONS}
          onChange={(e) => {
            setSortKey(e.target.value);
            setPage(1);
          }}
        />
      </Card>

      {list.isLoading ? <LoadingBlock label="Loading campaigns…" rows={2} /> : null}
      {list.isError ? (
        <Alert tone="error">{errMessage(list.error, "Could not load campaigns")}</Alert>
      ) : null}

      {list.data && items.length === 0 ? (
        <EmptyState
          data-testid="campaign-empty"
          title={filtered ? "No campaigns match these filters" : "No campaigns yet"}
          description={
            filtered
              ? "Try another status tab or clear the search."
              : "Create a campaign to group an offer with its pages, emails and creative."
          }
          action={
            !filtered ? (
              <Button
                data-testid="campaign-empty-create"
                onClick={() => navigate("/app/campaigns/new")}
              >
                Create your first campaign
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <div className="grid gap-4" data-testid="campaign-list">
        {items.map((c) => (
          <Card
            key={c.id}
            className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
            data-testid="campaign-row"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/app/campaigns/${c.id}`} className="font-semibold hover:underline">
                  {c.name}
                </Link>
                <StatusBadge status={c.status} />
              </div>
              <p className="mt-1 text-sm text-ink-soft">
                {[c.productName, c.vendorName].filter(Boolean).join(" · ") || "No product set"}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {c.assetCount ?? 0} linked asset{(c.assetCount ?? 0) === 1 ? "" : "s"}
                {c.startDate ? ` · starts ${formatDate(c.startDate)}` : ""}
                {c.endDate ? ` · ends ${formatDate(c.endDate)}` : ""} · updated{" "}
                {formatDate(c.updatedAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/app/campaigns/${c.id}`}>
                <Button variant="secondary">Open</Button>
              </Link>
              <Button variant="ghost" onClick={() => duplicate.mutate(c.id)}>
                Duplicate
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (
                    confirm(
                      `Delete "${c.name}"? Linked pages, emails and other assets are kept; the campaign and its activity history are removed.`,
                    )
                  ) {
                    remove.mutate(c.id);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {list.data ? (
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
