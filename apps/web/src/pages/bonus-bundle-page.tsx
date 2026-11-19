import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/studio/status-badge";
import { errMessage, formatMoney, nullIfBlank, parseOptionalNumber } from "@/lib/format";
import * as bonusesApi from "@/services/bonuses";
import type { BonusBundle, BonusSummary } from "@/services/bonuses";

export function BonusBundlePage() {
  const { bundleId = "" } = useParams();
  const query = useQuery({
    queryKey: ["bonuses", "bundle", bundleId],
    queryFn: () => bonusesApi.getBundle(bundleId),
    enabled: Boolean(bundleId),
  });

  if (query.isLoading) return <p className="text-sm text-ink-soft">Loading bundle…</p>;
  if (query.isError || !query.data) {
    return (
      <div className="grid gap-4" data-testid="bundle-error">
        <Alert tone="error">{errMessage(query.error, "Bundle not found")}</Alert>
        <div>
          <Link to="/app/bonuses">
            <Button variant="secondary">Back to Bonus Studio</Button>
          </Link>
        </div>
      </div>
    );
  }
  return <BundleForm key={`${query.data.id}:${query.data.updatedAt}`} bundle={query.data} />;
}

function BundleForm({ bundle }: { bundle: BonusBundle }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState(bundle.name);
  const [description, setDescription] = useState(bundle.description ?? "");
  const [displayedValue, setDisplayedValue] = useState(
    bundle.displayedValue === null ? "" : String(bundle.displayedValue),
  );
  const [bonusIds, setBonusIds] = useState<string[]>(bundle.items.map((i) => i.bonusId));
  const [toAdd, setToAdd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const allBonuses = useQuery({
    queryKey: ["bonuses", "picker"],
    queryFn: () => bonusesApi.listBonuses({ pageSize: 100, sort: "name", order: "asc" }),
  });

  // Details for bonuses currently in the bundle (server snapshot + picker list).
  const bonusById = useMemo(() => {
    const map = new Map<string, Pick<BonusSummary, "id" | "name" | "bonusValue" | "status" | "bonusType">>();
    for (const i of bundle.items) map.set(i.bonusId, i.bonus);
    for (const b of allBonuses.data?.items ?? []) map.set(b.id, b);
    return map;
  }, [bundle.items, allBonuses.data]);

  const initialIds = useMemo(() => bundle.items.map((i) => i.bonusId), [bundle.items]);
  const initialDisplayed = bundle.displayedValue === null ? "" : String(bundle.displayedValue);
  const dirty =
    name !== bundle.name ||
    description !== (bundle.description ?? "") ||
    displayedValue !== initialDisplayed ||
    JSON.stringify(bonusIds) !== JSON.stringify(initialIds);

  const sumOfValues = Math.round(
    bonusIds.reduce((s, id) => s + (bonusById.get(id)?.bonusValue ?? 0), 0) * 100,
  ) / 100;

  const applyServer = (next: BonusBundle) => {
    qc.setQueryData(["bonuses", "bundle", bundle.id], next);
    void qc.invalidateQueries({ queryKey: ["bonuses", "bundles"] });
  };

  const payload = () => ({
    name: name.trim(),
    description: nullIfBlank(description),
    displayedValue: parseOptionalNumber(displayedValue),
    bonusIds,
  });

  function validate(): string | null {
    if (!name.trim()) return "Bundle name is required.";
    if (displayedValue.trim() && parseOptionalNumber(displayedValue) === null) {
      return "Displayed value must be a number.";
    }
    return null;
  }

  const saveMutation = useMutation({
    mutationFn: () => bonusesApi.updateBundle(bundle.id, payload()),
    onSuccess: (next) => {
      setNotice("Bundle saved.");
      applyServer(next);
    },
    onError: (e) => setError(errMessage(e, "Save failed")),
  });

  const statusMutation = useMutation({
    mutationFn: async (action: "publish" | "unpublish" | "archive") => {
      if (dirty) await bonusesApi.updateBundle(bundle.id, payload());
      if (action === "publish") return bonusesApi.publishBundle(bundle.id);
      if (action === "unpublish") return bonusesApi.unpublishBundle(bundle.id);
      return bonusesApi.archiveBundle(bundle.id);
    },
    onSuccess: (next) => {
      setNotice(`Bundle is now ${next.status}.`);
      applyServer(next);
    },
    onError: (e) => setError(errMessage(e, "Status change failed")),
  });

  const deleteMutation = useMutation({
    mutationFn: () => bonusesApi.deleteBundle(bundle.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["bonuses", "bundles"] });
      navigate("/app/bonuses");
    },
    onError: (e) => setError(errMessage(e, "Delete failed")),
  });

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= bonusIds.length) return;
    const next = [...bonusIds];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setBonusIds(next);
  };

  const available = (allBonuses.data?.items ?? []).filter((b) => !bonusIds.includes(b.id));
  const busy = saveMutation.isPending || statusMutation.isPending;

  return (
    <div className="grid gap-6" data-testid="bonus-bundle">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/70 pb-5">
        <div>
          <Link
            to="/app/bonuses"
            className="text-sm font-medium text-ink-soft transition hover:text-accent hover:underline"
          >
            ← Bundles
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="font-display text-4xl text-ink">{name || "Untitled Bundle"}</h2>
            <StatusBadge status={bundle.status} />
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {bundle.status !== "PUBLISHED" ? (
            <Button
              data-testid="bundle-publish"
              disabled={busy}
              onClick={() => {
                const v = validate();
                if (v) return setError(v);
                setError(null);
                statusMutation.mutate("publish");
              }}
            >
              Publish
            </Button>
          ) : (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => statusMutation.mutate("unpublish")}
            >
              Unpublish
            </Button>
          )}
          {bundle.status !== "ARCHIVED" ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => statusMutation.mutate("archive")}
            >
              Archive
            </Button>
          ) : null}
          <Button
            variant="danger"
            loading={deleteMutation.isPending}
            onClick={() => {
              if (confirm(`Delete bundle "${bundle.name}"? Bonuses are kept.`)) {
                deleteMutation.mutate();
              }
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-6">
          <Card className="grid gap-4">
            <h3 className="font-semibold text-ink">Bundle details</h3>
            <Input
              label="Name"
              data-testid="bundle-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Textarea
              label="Description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Input
              label="Displayed value (USD) — the marketing value shown for the whole bundle"
              inputMode="decimal"
              value={displayedValue}
              onChange={(e) => setDisplayedValue(e.target.value)}
            />
          </Card>

          <Card className="grid gap-4" data-testid="bundle-items">
            <h3 className="font-semibold text-ink">Bonuses in this bundle</h3>
            {bonusIds.length === 0 ? (
              <p className="text-sm text-ink-soft">No bonuses added yet.</p>
            ) : (
              <ol className="grid gap-2">
                {bonusIds.map((id, index) => {
                  const b = bonusById.get(id);
                  return (
                    <li
                      key={id}
                      data-testid="bundle-item"
                      className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5"
                    >
                      <span className="w-6 text-sm tabular-nums text-ink-soft">{index + 1}.</span>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/app/bonuses/${id}`}
                          className="font-medium hover:underline"
                        >
                          {b?.name ?? "Unknown bonus"}
                        </Link>
                        <p className="text-xs text-ink-soft">
                          {b ? `${b.status} · ${formatMoney(b.bonusValue)}` : id}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        aria-label={`Move ${b?.name ?? "bonus"} up`}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        ↑
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Move ${b?.name ?? "bonus"} down`}
                        disabled={index === bonusIds.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        ↓
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setBonusIds(bonusIds.filter((x) => x !== id))}
                      >
                        Remove
                      </Button>
                    </li>
                  );
                })}
              </ol>
            )}
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1">
                <Select
                  label="Add a bonus"
                  data-testid="bundle-add-select"
                  value={toAdd}
                  options={[
                    {
                      value: "",
                      label: allBonuses.isLoading
                        ? "Loading bonuses…"
                        : available.length
                          ? "Choose a bonus"
                          : "No more bonuses available",
                    },
                    ...available.map((b) => ({ value: b.id, label: b.name })),
                  ]}
                  onChange={(e) => setToAdd(e.target.value)}
                />
              </div>
              <Button
                variant="secondary"
                data-testid="bundle-add"
                disabled={!toAdd}
                onClick={() => {
                  setBonusIds([...bonusIds, toAdd]);
                  setToAdd("");
                }}
              >
                Add to bundle
              </Button>
            </div>
          </Card>
        </div>

        <aside className="grid content-start gap-4">
          <Card className="grid gap-3">
            <Button
              data-testid="bundle-save"
              disabled={!dirty}
              loading={saveMutation.isPending}
              onClick={() => {
                const v = validate();
                if (v) return setError(v);
                setError(null);
                setNotice(null);
                saveMutation.mutate();
              }}
            >
              Save bundle
            </Button>
          </Card>
          <Card className="grid gap-2" data-testid="bundle-value">
            <p className="eyebrow">Value</p>
            <p className="text-sm text-ink-soft">
              Sum of bonus values (calculated):{" "}
              <span className="font-semibold text-ink">{formatMoney(sumOfValues)}</span>
            </p>
            <p className="text-sm text-ink-soft">
              Displayed value (you set):{" "}
              <span className="font-semibold text-ink">
                {formatMoney(parseOptionalNumber(displayedValue))}
              </span>
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
