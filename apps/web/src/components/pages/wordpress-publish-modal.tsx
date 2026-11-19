import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Globe2, PlugZap, Trash2, X } from "lucide-react";
import type { WordpressSiteSummary } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/services/api";
import * as wordpressApi from "@/services/wordpress";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  pageId: string;
  pageTitle: string;
  initialSiteId?: string | null;
  wordpressUrl?: string | null;
  onClose: () => void;
  onPublished: (result: {
    wordpressUrl: string;
    status: string;
  }) => void;
};

export function WordpressPublishModal({
  open,
  pageId,
  pageTitle,
  initialSiteId,
  wordpressUrl,
  onClose,
  onPublished,
}: Props) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"deploy" | "connect">("deploy");
  const [selectedSiteId, setSelectedSiteId] = useState<string>("");
  const [publishStatus, setPublishStatus] = useState<"publish" | "draft">(
    "publish",
  );
  const [error, setError] = useState<string | null>(null);
  const [connectForm, setConnectForm] = useState({
    label: "",
    siteUrl: "",
    username: "",
    appPassword: "",
  });

  const sitesQuery = useQuery({
    queryKey: ["wordpress-sites"],
    queryFn: () => wordpressApi.listWordpressSites(),
    enabled: open,
  });

  const sites = sitesQuery.data?.items ?? [];

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConnectForm({
      label: "",
      siteUrl: "",
      username: "",
      appPassword: "",
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (sites.length === 0) {
      setMode("connect");
      setSelectedSiteId("");
      return;
    }
    setMode("deploy");
    const preferred =
      (initialSiteId && sites.find((s) => s.id === initialSiteId)?.id) ||
      sites[0]?.id ||
      "";
    setSelectedSiteId(preferred);
  }, [open, sites, initialSiteId]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const selectedSite = useMemo(
    () => sites.find((s) => s.id === selectedSiteId) ?? null,
    [sites, selectedSiteId],
  );

  const connectMutation = useMutation({
    mutationFn: () =>
      wordpressApi.connectWordpressSite({
        label: connectForm.label || undefined,
        siteUrl: connectForm.siteUrl,
        username: connectForm.username,
        appPassword: connectForm.appPassword,
      }),
    onSuccess: async (data) => {
      setError(null);
      await qc.invalidateQueries({ queryKey: ["wordpress-sites"] });
      setSelectedSiteId(data.site.id);
      setMode("deploy");
      setConnectForm({
        label: "",
        siteUrl: "",
        username: "",
        appPassword: "",
      });
    },
    onError: (err) =>
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not connect WordPress",
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (siteId: string) => wordpressApi.deleteWordpressSite(siteId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["wordpress-sites"] });
    },
    onError: (err) =>
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not remove connection",
      ),
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSiteId) throw new Error("Select a WordPress site");
      return wordpressApi.publishPageToWordpress(pageId, {
        siteId: selectedSiteId,
        status: publishStatus,
      });
    },
    onSuccess: async (data) => {
      setError(null);
      await qc.invalidateQueries({ queryKey: ["page", pageId] });
      await qc.invalidateQueries({ queryKey: ["pages"] });
      onPublished({
        wordpressUrl: data.deploy.wordpressUrl,
        status: data.deploy.status,
      });
    },
    onError: (err) =>
      setError(
        err instanceof ApiClientError
          ? err.message
          : "WordPress publish failed",
      ),
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-ink/40 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="wordpress-publish-modal-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wordpress-publish-title"
        data-testid="wordpress-publish-modal"
        className="w-full max-w-[520px] overflow-hidden rounded-[28px] border border-line bg-surface text-ink shadow-[var(--shadow-shell)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line bg-paper/60 px-5 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-[0_8px_20px_rgba(47,107,255,0.28)]">
              <Globe2 className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h2
                id="wordpress-publish-title"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                Publish to WordPress
              </h2>
              <p className="mt-0.5 truncate text-sm text-ink-soft">
                Deploy “{pageTitle}” to your connected site
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="rounded-xl p-1.5 text-ink-muted transition hover:bg-mist hover:text-ink"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-4 px-5 py-4">
          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="flex gap-2 rounded-2xl border border-line bg-mist/40 p-1">
            <button
              type="button"
              className={cn(
                "flex-1 rounded-xl px-3 py-2 text-sm font-medium transition",
                mode === "deploy"
                  ? "bg-surface text-ink shadow-[var(--shadow-xs)]"
                  : "text-ink-soft hover:text-ink",
              )}
              onClick={() => setMode("deploy")}
            >
              Deploy
            </button>
            <button
              type="button"
              className={cn(
                "flex-1 rounded-xl px-3 py-2 text-sm font-medium transition",
                mode === "connect"
                  ? "bg-surface text-ink shadow-[var(--shadow-xs)]"
                  : "text-ink-soft hover:text-ink",
              )}
              onClick={() => setMode("connect")}
              data-testid="wordpress-connect-tab"
            >
              Connect site
            </button>
          </div>

          {mode === "connect" ? (
            <div className="grid gap-3" data-testid="wordpress-connect-form">
              <p className="text-xs leading-relaxed text-ink-soft">
                Use a WordPress{" "}
                <span className="font-medium text-ink">
                  Application Password
                </span>{" "}
                (Users → Profile → Application Passwords). Regular login
                passwords will not work.
              </p>
              <Input
                label="Label (optional)"
                value={connectForm.label}
                placeholder="My offer site"
                onChange={(e) =>
                  setConnectForm((prev) => ({
                    ...prev,
                    label: e.target.value,
                  }))
                }
              />
              <Input
                label="Site URL"
                value={connectForm.siteUrl}
                placeholder="https://yoursite.com"
                data-testid="wordpress-site-url"
                onChange={(e) =>
                  setConnectForm((prev) => ({
                    ...prev,
                    siteUrl: e.target.value,
                  }))
                }
              />
              <Input
                label="Username"
                value={connectForm.username}
                placeholder="wordpress-username"
                data-testid="wordpress-username"
                onChange={(e) =>
                  setConnectForm((prev) => ({
                    ...prev,
                    username: e.target.value,
                  }))
                }
              />
              <Input
                label="Application password"
                type="password"
                value={connectForm.appPassword}
                placeholder="xxxx xxxx xxxx xxxx xxxx xxxx"
                data-testid="wordpress-app-password"
                onChange={(e) =>
                  setConnectForm((prev) => ({
                    ...prev,
                    appPassword: e.target.value,
                  }))
                }
              />
              <Button
                data-testid="wordpress-connect-submit"
                loading={connectMutation.isPending}
                disabled={
                  !connectForm.siteUrl.trim() ||
                  !connectForm.username.trim() ||
                  !connectForm.appPassword.trim()
                }
                onClick={() => connectMutation.mutate()}
              >
                <PlugZap className="h-4 w-4" />
                Connect & verify
              </Button>
            </div>
          ) : (
            <div className="grid gap-3" data-testid="wordpress-deploy-form">
              {sitesQuery.isLoading ? (
                <p className="text-sm text-ink-soft">Loading sites…</p>
              ) : sites.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-mist/30 p-4 text-sm text-ink-soft">
                  No WordPress site connected yet. Use{" "}
                  <button
                    type="button"
                    className="font-medium text-accent underline-offset-2 hover:underline"
                    onClick={() => setMode("connect")}
                  >
                    Connect site
                  </button>{" "}
                  first.
                </div>
              ) : (
                <>
                  <label className="grid gap-1.5 text-xs font-medium text-ink-soft">
                    WordPress site
                    <select
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                      value={selectedSiteId}
                      data-testid="wordpress-site-select"
                      onChange={(e) => setSelectedSiteId(e.target.value)}
                    >
                      {sites.map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.label} · {site.siteUrl}
                          {site.status === "ERROR" ? " (error)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {selectedSite ? (
                    <SiteCard
                      site={selectedSite}
                      onRemove={() => {
                        if (
                          confirm(
                            `Disconnect ${selectedSite.label}? Existing WordPress pages stay on the site.`,
                          )
                        ) {
                          deleteMutation.mutate(selectedSite.id);
                        }
                      }}
                      removing={deleteMutation.isPending}
                    />
                  ) : null}

                  <label className="grid gap-1.5 text-xs font-medium text-ink-soft">
                    WordPress status
                    <select
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                      value={publishStatus}
                      onChange={(e) =>
                        setPublishStatus(e.target.value as "publish" | "draft")
                      }
                    >
                      <option value="publish">Publish live</option>
                      <option value="draft">Save as WordPress draft</option>
                    </select>
                  </label>

                  {wordpressUrl ? (
                    <a
                      href={wordpressUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open last deployed page
                    </a>
                  ) : null}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line bg-paper/40 px-5 py-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {mode === "deploy" ? (
            <Button
              data-testid="wordpress-deploy-submit"
              loading={publishMutation.isPending}
              disabled={!selectedSiteId || sites.length === 0}
              onClick={() => publishMutation.mutate()}
            >
              {publishStatus === "publish"
                ? "Deploy to WordPress"
                : "Push draft to WordPress"}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SiteCard({
  site,
  onRemove,
  removing,
}: {
  site: WordpressSiteSummary;
  onRemove: () => void;
  removing?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-mist/30 px-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">{site.label}</p>
        <p className="truncate text-xs text-ink-muted">{site.siteUrl}</p>
        <p className="mt-1 text-[11px] text-ink-soft">
          {site.status === "CONNECTED" ? "Connected" : "Needs attention"}
          {site.lastCheckedAt
            ? ` · checked ${new Date(site.lastCheckedAt).toLocaleString()}`
            : ""}
        </p>
      </div>
      <button
        type="button"
        aria-label="Disconnect site"
        className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface hover:text-danger"
        disabled={removing}
        onClick={onRemove}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
