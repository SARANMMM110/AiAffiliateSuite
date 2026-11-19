import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  WHITELABEL_MENU_KEYS,
  type WhitelabelDomain,
  type WhitelabelMenuLabels,
} from "@aas/shared";
import {
  ArrowRight,
  Check,
  LayoutTemplate,
  Monitor,
} from "lucide-react";
import {
  appBrandFromDraft,
  BrandPreviewProvider,
} from "@/app/brand-context";
import { useAuth } from "@/app/auth-context";
import {
  WlEditProvider,
  type WlBrandDraft,
} from "@/components/whitelabel/wl-edit-context";
import { WlNavGuard } from "@/components/whitelabel/wl-editable";
import { PageHeader } from "@/components/studio/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { errMessage } from "@/lib/format";
import { APP_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { AuthLayout } from "@/layouts/auth-layout";
import { AppShell } from "@/layouts/app-shell";
import { DashboardPage } from "@/pages/dashboard-page";
import { LoginPage } from "@/pages/login-page";
import { SalesPage } from "@/pages/sales-page";
import { resolveApiUrl } from "@/services/api";
import { uploadFile } from "@/services/uploads";
import * as whitelabelApi from "@/services/whitelabel";

const MENU_EDITOR_KEY_SET = new Set<string>(
  WHITELABEL_MENU_KEYS.filter((key) => APP_NAV.some((item) => item.to === key)),
);

const TEMP_DOMAIN = "brand.demo.local";
const TEMP_DNS_NOTES =
  "Temporary local setup — demo DNS notes for Whitelabel testing.";

type StudioMode = "sales" | "application";
type AppView = "workspace" | "login";

const defaultMenuLabels = (): WhitelabelMenuLabels => {
  const labels: WhitelabelMenuLabels = {};
  for (const item of APP_NAV) {
    if (MENU_EDITOR_KEY_SET.has(item.to)) labels[item.to] = item.label;
  }
  return labels;
};

function formFromDomain(domain: WhitelabelDomain | null): WlBrandDraft {
  const defaults = defaultMenuLabels();
  return {
    brandName: domain?.brandName ?? "",
    companyName: domain?.companyName ?? "",
    tagline: domain?.tagline ?? "",
    logoUrl: domain?.logoUrl ?? "",
    iconUrl: domain?.iconUrl ?? "",
    primaryColor: domain?.primaryColor ?? "#2F6BFF",
    secondaryColor: domain?.secondaryColor ?? "#F59E0B",
    websiteUrl: domain?.websiteUrl ?? "",
    supportEmail: domain?.supportEmail ?? "",
    loginHeadline: domain?.loginHeadline ?? "",
    loginBody: domain?.loginBody ?? "",
    salesHeadline: domain?.salesHeadline ?? "",
    salesBody: domain?.salesBody ?? "",
    menuLabels: { ...defaults, ...(domain?.menuLabels ?? {}) },
  };
}

function DomainGate({
  domain,
  unlocking,
  onUnlockTemp,
  error,
}: {
  domain: WhitelabelDomain | null;
  unlocking?: boolean;
  onUnlockTemp?: () => void;
  error?: string | null;
}) {
  const inProgress = Boolean(domain && domain.status !== "ACTIVE");
  return (
    <Card
      className="relative overflow-hidden border-accent/20 bg-gradient-to-br from-[#eef4ff] via-white to-[#f8fbff] p-8"
      data-testid="whitelabel-domain-gate"
    >
      <Badge className="bg-accent text-white">Required first</Badge>
      <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink">
        Connect a custom domain to unlock Whitelabel
      </h2>
      <p className="mt-3 max-w-xl text-ink-soft">
        Click-to-edit on the sales page and application only publishes on your
        connected hostname. The main site stays unchanged.
      </p>
      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        {onUnlockTemp ? (
          <Button
            loading={unlocking}
            onClick={onUnlockTemp}
            data-testid="whitelabel-temp-unlock"
          >
            Unlock with temporary domain
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        ) : null}
        <Link to="/app/domains">
          <Button variant="secondary">
            {inProgress ? "Finish domain setup" : "Open custom domain"}
          </Button>
        </Link>
      </div>
    </Card>
  );
}

function ApplicationCanvas({ view }: { view: AppView }) {
  return (
    <div
      className="max-h-[78vh] overflow-y-auto overflow-x-hidden"
      data-testid="wl-app-canvas"
    >
      <WlNavGuard>
        {view === "login" ? (
          <AuthLayout preview>
            <LoginPage preview />
          </AuthLayout>
        ) : (
          <div className="h-[min(78vh,900px)]">
            <AppShell preview previewChildren={<DashboardPage />} />
          </div>
        )}
      </WlNavGuard>
    </div>
  );
}

export function WhitelabelPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canWhitelabel = user?.planCode === "WHITELABEL";
  const [form, setForm] = useState<WlBrandDraft>(formFromDomain(null));
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<StudioMode>("sales");
  const [appView, setAppView] = useState<AppView>("workspace");
  const [editMode, setEditMode] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const domains = useQuery({
    queryKey: ["whitelabel", "domains"],
    queryFn: () => whitelabelApi.listWhitelabelDomains(),
    enabled: canWhitelabel,
    refetchOnMount: "always",
  });

  const domainList = domains.data?.domains ?? [];
  const liveDomain = domainList.find((d) => d.status === "ACTIVE") ?? null;
  const pendingDomain =
    domainList.find(
      (d) => d.status !== "ACTIVE" && d.status !== "DISABLED",
    ) ?? null;
  const live = Boolean(liveDomain);

  useEffect(() => {
    setForm(formFromDomain(liveDomain));
  }, [
    liveDomain?.id,
    liveDomain?.brandName,
    liveDomain?.logoUrl,
    liveDomain?.salesHeadline,
    liveDomain?.loginHeadline,
  ]);

  const previewBrand = useMemo(() => {
    if (!liveDomain) return null;
    return appBrandFromDraft({
      brandName: form.brandName,
      tagline: form.tagline,
      logoUrl: form.logoUrl,
      iconUrl: form.iconUrl,
      primaryColor: form.primaryColor,
      secondaryColor: form.secondaryColor,
      loginHeadline: form.loginHeadline,
      loginBody: form.loginBody,
      salesHeadline: form.salesHeadline,
      salesBody: form.salesBody,
      menuLabels: form.menuLabels,
      supportEmail: form.supportEmail,
      hostname: liveDomain.hostname,
    });
  }, [form, liveDomain]);

  async function unlockWithTemporaryDomain() {
    setUnlocking(true);
    setGateError(null);
    try {
      const connected = await whitelabelApi.connectWhitelabelDomain({
        hostname: TEMP_DOMAIN,
      });
      await whitelabelApi.markDnsDone(connected.domain.id, TEMP_DNS_NOTES);
      await whitelabelApi.verifyWhitelabelDomain(connected.domain.id, true);
      setSuccess(`Temporary domain ${TEMP_DOMAIN} connected.`);
      await qc.invalidateQueries({ queryKey: ["whitelabel", "domains"] });
    } catch (e) {
      setGateError(errMessage(e, "Could not unlock with temporary domain"));
    } finally {
      setUnlocking(false);
    }
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!liveDomain) throw new Error("Connect a custom domain first");
      return whitelabelApi.updateWhitelabelBrand(liveDomain.id, {
        brandName: form.brandName.trim() || null,
        companyName: form.companyName.trim() || null,
        tagline: form.tagline.trim() || null,
        logoUrl: form.logoUrl.trim() || null,
        iconUrl: form.iconUrl.trim() || null,
        primaryColor: form.primaryColor || null,
        secondaryColor: form.secondaryColor || null,
        websiteUrl: form.websiteUrl.trim() || null,
        supportEmail: form.supportEmail.trim() || null,
        loginHeadline: form.loginHeadline.trim() || null,
        loginBody: form.loginBody.trim() || null,
        salesHeadline: form.salesHeadline.trim() || null,
        salesBody: form.salesBody.trim() || null,
        menuLabels: form.menuLabels,
      });
    },
    onSuccess: async () => {
      setError(null);
      setSuccess(
        `Published to ${liveDomain?.hostname} only. Main site unchanged.`,
      );
      await qc.invalidateQueries({ queryKey: ["whitelabel", "domains"] });
    },
    onError: (e) => {
      setSuccess(null);
      setError(errMessage(e, "Could not save branding"));
    },
  });

  async function onUploadLogo(file: File | null) {
    if (!file || !live) return;
    setUploading(true);
    setError(null);
    try {
      const asset = await uploadFile(file);
      const url = resolveApiUrl(asset.url) || asset.url;
      setForm((prev) => ({ ...prev, logoUrl: url }));
    } catch (e) {
      setError(errMessage(e, "Could not upload logo"));
    } finally {
      setUploading(false);
    }
  }

  if (!canWhitelabel) return <Navigate to="/app" replace />;

  if (domains.isLoading && !domains.data) {
    return (
      <div className="grid gap-6" data-testid="whitelabel-page">
        <PageHeader title="Whitelabel" description="Loading…" />
        <Card className="p-8 text-sm text-ink-soft">Loading brand studio…</Card>
      </div>
    );
  }

  if (domains.isError) {
    return (
      <div className="grid gap-6" data-testid="whitelabel-page">
        <Alert tone="error">
          {errMessage(domains.error, "Could not load custom domains")}
        </Alert>
        <Button onClick={() => void domains.refetch()}>Retry</Button>
      </div>
    );
  }

  if (!live) {
    return (
      <div className="grid gap-6" data-testid="whitelabel-page">
        <PageHeader
          eyebrow="Tier 3 · Whitelabel"
          title="Whitelabel"
          description="Edit the sales page and application directly — publishes on your domain only."
        />
        <DomainGate
          domain={pendingDomain}
          unlocking={unlocking}
          onUnlockTemp={() => void unlockWithTemporaryDomain()}
          error={gateError}
        />
      </div>
    );
  }

  const domain = liveDomain!;

  return (
    <div className="grid gap-4" data-testid="whitelabel-page">
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void onUploadLogo(e.target.files?.[0] ?? null)}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">
            Whitelabel studio
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
            Whitelabel
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Click any text on the page to edit — like Canva. Publishes to{" "}
            <code className="text-ink">{domain.hostname}</code> only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ok">Live · {domain.hostname}</Badge>
          <a
            href={`https://${domain.hostname}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-accent hover:underline"
          >
            Preview domain ↗
          </a>
          <Button
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            data-testid="whitelabel-publish"
          >
            Publish brand
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}

      <Alert tone="info">
        <p className="font-semibold flex items-center gap-2">
          <Check className="h-4 w-4 text-ok" />
          Publishes to your domain only
        </p>
        <p className="mt-1 text-sm">
          Changes appear on <code>{domain.hostname}</code>. The main AI Affiliate
          Suite site never shows this brand.{" "}
          <Link to="/app/domains" className="font-semibold underline">
            Manage domain
          </Link>
        </p>
      </Alert>

      {/* Top control bar — SMB edit-mode style */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-sm">
        <label className="inline-flex cursor-pointer items-center gap-3">
          <span
            className={cn(
              "relative h-7 w-12 rounded-full transition",
              editMode ? "bg-ok" : "bg-ink-muted/40",
            )}
          >
            <input
              type="checkbox"
              className="peer sr-only"
              checked={editMode}
              onChange={(e) => setEditMode(e.target.checked)}
            />
            <span
              className={cn(
                "absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition",
                editMode && "translate-x-5",
              )}
            />
          </span>
          <span className="text-sm">
            <strong className="text-ink">Edit mode</strong>
            <span className="mt-0.5 block text-xs text-ink-muted">
              {editMode
                ? "On — click any wording or logo on the preview to change it"
                : "Off — preview only"}
            </span>
          </span>
        </label>

        <div className="mx-1 hidden h-8 w-px bg-line sm:block" />

        <div
          className="inline-flex rounded-full border border-line bg-mist/50 p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sales"}
            onClick={() => setMode("sales")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
              mode === "sales"
                ? "bg-accent text-white"
                : "text-ink-soft hover:text-ink",
            )}
          >
            <Monitor className="h-3.5 w-3.5" />
            Sales page
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "application"}
            onClick={() => setMode("application")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
              mode === "application"
                ? "bg-accent text-white"
                : "text-ink-soft hover:text-ink",
            )}
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            Application
          </button>
        </div>

        {mode === "application" ? (
          <div className="inline-flex rounded-full border border-line p-1">
            <button
              type="button"
              onClick={() => setAppView("workspace")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold",
                appView === "workspace"
                  ? "bg-ink text-white"
                  : "text-ink-soft",
              )}
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => setAppView("login")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold",
                appView === "login" ? "bg-ink text-white" : "text-ink-soft",
              )}
            >
              Login
            </button>
          </div>
        ) : null}

      </div>

      {/* Full-bleed click-to-edit canvas */}
      <WlEditProvider
        enabled={editMode}
        draft={form}
        onChange={setForm}
        onUploadLogo={() => logoInputRef.current?.click()}
      >
        <div
          className="relative overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_12px_40px_rgba(20,30,60,0.08)]"
          data-testid="whitelabel-studio"
        >
          {mode === "sales" && previewBrand ? (
            <div
              className="max-h-[78vh] overflow-y-auto overflow-x-hidden"
              data-testid="wl-sales-frame"
            >
              <BrandPreviewProvider brand={previewBrand}>
                <WlNavGuard>
                  <SalesPage preview />
                </WlNavGuard>
              </BrandPreviewProvider>
            </div>
          ) : null}

          {mode === "application" && previewBrand ? (
            <BrandPreviewProvider brand={previewBrand}>
              <ApplicationCanvas view={appView} />
            </BrandPreviewProvider>
          ) : null}
        </div>
      </WlEditProvider>
    </div>
  );
}
