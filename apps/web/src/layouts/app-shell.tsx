import { useEffect, useId, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Coins,
  FileText,
  Home,
  Image,
  BookOpen,
  LogOut,
  Mail,
  Menu,
  Mic2,
  PenLine,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  planNameForCode,
  planTierForCode,
  planTierLabel,
  type PlanCode,
  type PlanTier,
} from "@aas/shared";
import { useAuth } from "@/app/auth-context";
import { useBrand } from "@/app/brand-context";
import {
  WlLogo,
  WlMenuText,
  WlSafeLink,
  useWlStudio,
} from "@/components/whitelabel/wl-editable";
import { useCredits } from "@/hooks/use-credits";
import { Button } from "@/components/ui/button";
import { PLATFORM_LOGO_URL } from "@/lib/brand-assets";
import { APP_NAV, titleForPath } from "@/lib/nav";
import { cn } from "@/lib/utils";

const icons = {
  "/app": Home,
  "/app/pages": FileText,
  "/app/voice": Mic2,
  "/app/videos": Video,
  "/app/bonuses": Sparkles,
  "/app/thumbnails": Image,
  "/app/email": Mail,
  "/app/write": PenLine,
  "/app/knowledge": BookOpen,
  "/app/agency": Users,
  "/app/credits": Coins,
  "/app/credits/buy": ShoppingCart,
  "/app/account": Settings,
} as const;

const AGENCY_PLANS = new Set([
  "AGENCY_50",
  "AGENCY_100",
  "AGENCY_250",
  "WHITELABEL",
]);

function SidebarPlanCard({
  planCode,
  planName,
  planTier,
}: {
  planCode?: PlanCode | null;
  planName?: string | null;
  planTier?: PlanTier | null;
}) {
  if (!planCode) return null;
  const name = planName || planNameForCode(planCode) || planCode;
  const tier = planTier || planTierForCode(planCode);
  const tierText = planTierLabel(tier);

  return (
    <div
      className="mb-4 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
      data-testid="sidebar-plan-card"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
        Your plan
      </p>
      <p className="mt-1 truncate text-sm font-bold text-white">{name}</p>
      {tierText ? (
        <p className="mt-0.5 truncate text-[11px] font-medium text-[#bfdbfe]">
          {tierText}
        </p>
      ) : (
        <p className="mt-0.5 truncate text-[11px] font-medium text-white/55">
          {planCode}
        </p>
      )}
    </div>
  );
}

function NavItems({
  onNavigate,
  planCode,
  planName,
  planTier,
}: {
  onNavigate?: () => void;
  planCode?: PlanCode | null;
  planName?: string | null;
  planTier?: PlanTier | null;
}) {
  const brand = useBrand();
  const showAgency = Boolean(planCode && AGENCY_PLANS.has(planCode));
  const items = APP_NAV.filter((i) => {
    if (i.to === "/app/agency") return showAgency;
    return true;
  }).map((i) => ({
    ...i,
    label: brand.menuLabels[i.to] || i.label,
  }));

  const primary = items.filter(
    (i) =>
      i.to !== "/app/credits" &&
      i.to !== "/app/credits/buy" &&
      i.to !== "/app/account" &&
      i.to !== "/app/agency",
  );
  const secondary = items.filter(
    (i) =>
      i.to === "/app/credits" ||
      i.to === "/app/credits/buy" ||
      i.to === "/app/account" ||
      i.to === "/app/agency",
  );

  const inStudio = useWlStudio();

  const renderLink = (item: (typeof items)[number]) => {
    const Icon = icons[item.to as keyof typeof icons] ?? Home;
    if (inStudio) {
      return (
        <span
          key={item.to}
          className={cn(
            "medlio-nav-link",
            item.to === "/app" && "is-active",
          )}
          aria-disabled="true"
        >
          <Icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
          <WlMenuText path={item.to} className="flex-1 truncate">
            {item.label}
          </WlMenuText>
        </span>
      );
    }
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) => cn("medlio-nav-link", isActive && "is-active")}
      >
        <Icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
        <span className="flex-1 truncate">{item.label}</span>
      </NavLink>
    );
  };

  return (
    <nav className="flex min-h-0 flex-1 flex-col overflow-hidden py-1" data-testid="app-sidebar-nav">
      <SidebarPlanCard
        planCode={planCode}
        planName={planName}
        planTier={planTier}
      />
      <div className="flex flex-col gap-0.5">{primary.map(renderLink)}</div>
      <div className="mt-auto flex flex-col gap-0.5 border-t border-white/15 pt-3">
        {secondary.map(renderLink)}
      </div>
    </nav>
  );
}

function initials(name?: string | null, email?: string | null) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    const a = parts[0]?.[0] ?? "";
    const b = parts[1]?.[0] ?? "";
    return `${a}${b}`.toUpperCase() || "U";
  }
  return source.slice(0, 2).toUpperCase() || "U";
}

function isPageBuilderRoute(pathname: string) {
  return /^\/app\/pages\/[^/]+\/?$/.test(pathname);
}

type AppShellProps = {
  /** Whitelabel studio — original chrome, no route navigation. */
  preview?: boolean;
  previewChildren?: ReactNode;
};

export function AppShell({
  preview = false,
  previewChildren,
}: AppShellProps = {}) {
  const { user, logout } = useAuth();
  const appBrand = useBrand();
  const credits = useCredits();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const drawerId = useId();
  const pageTitle = preview
    ? appBrand.menuLabels["/app"] || "Dashboard"
    : titleForPath(location.pathname);
  const builderMode = !preview && isPageBuilderRoute(location.pathname);
  useEffect(() => {
    if (preview) return;
    setMobileOpen(false);
  }, [location.pathname, preview]);

  useEffect(() => {
    if (!mobileOpen || preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobileOpen, preview]);

  const brand = (
    <WlSafeLink
      to="/app"
      className="mb-5 block shrink-0 px-1"
      aria-label="AI Affiliate Suite"
    >
      <span
        className="block"
        onClick={() => {
          if (!preview) setMobileOpen(false);
        }}
      >
        <WlLogo
          src={appBrand.logoUrl || PLATFORM_LOGO_URL}
          alt="AI Affiliate Suite"
          className="h-11 w-auto max-w-[11.5rem] object-contain"
          fallback={null}
        />
      </span>
    </WlSafeLink>
  );

  const sidebarBody = (opts?: { showSignOut?: boolean; includeBrand?: boolean }) => (
    <>
      {opts?.includeBrand === false ? null : brand}
      <NavItems
        planCode={user?.planCode}
        planName={user?.planName}
        planTier={user?.planTier}
        onNavigate={() => setMobileOpen(false)}
      />
      {opts?.showSignOut && !preview ? (
        <button
          type="button"
          className="mt-4 inline-flex items-center gap-2 px-1 text-xs font-semibold text-white/80 hover:text-white"
          onClick={async () => {
            await logout();
            navigate("/login");
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      ) : null}
    </>
  );

  // Full-screen studios (page builder) — no app chrome / sidebar.
  if (builderMode) {
    return (
      <div className="h-dvh overflow-hidden bg-paper" data-testid="builder-shell">
        <h1 className="sr-only">{pageTitle}</h1>
        <Outlet />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden bg-paper p-3 sm:p-4 lg:p-5",
        preview ? "h-full min-h-[640px]" : "h-dvh",
      )}
      data-testid={preview ? "app-shell-preview" : "app-shell"}
    >
      {/* Viewport-locked shell: sidebar fills full height, only main scrolls */}
      <div className="mx-auto flex h-full max-w-[1500px] overflow-hidden rounded-[32px] bg-surface shadow-[var(--shadow-shell)]">
        {/* Desktop sidebar — full height, never scrolls */}
        <aside className="relative z-10 hidden h-full w-[15.75rem] shrink-0 flex-col overflow-hidden bg-sidebar py-5 pl-4 pr-0 text-white lg:flex xl:w-60">
          <div
            className="pointer-events-none absolute -left-10 bottom-10 h-40 w-40 rounded-full bg-white/10 blur-2xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -right-8 top-24 h-28 w-28 rounded-full bg-[#93c5fd]/30 blur-2xl"
            aria-hidden
          />
          <div className="relative flex h-full min-h-0 flex-col overflow-hidden">{sidebarBody()}</div>
        </aside>

        {/* Mobile drawer — skip nested fixed drawer while previewing inside studio */}
        {mobileOpen && !preview ? (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-labelledby={drawerId}>
            <button
              type="button"
              className="absolute inset-0 bg-ink/40"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="absolute inset-y-0 left-0 flex w-[min(19rem,88vw)] flex-col overflow-hidden bg-sidebar py-5 pl-5 pr-5 text-white shadow-lg">
              <div className="mb-2 flex items-start justify-between gap-3 pr-1">
                <div id={drawerId} className="min-w-0 flex-1">
                  <WlLogo
                    src={appBrand.logoUrl || PLATFORM_LOGO_URL}
                    alt="AI Affiliate Suite"
                    className="h-10 w-auto max-w-[11rem] object-contain"
                    fallback={null}
                  />
                </div>
                <button
                  type="button"
                  className="rounded-xl p-2 text-white/80 hover:bg-white/10"
                  aria-label="Close menu"
                  onClick={() => setMobileOpen(false)}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {sidebarBody({ showSignOut: true, includeBrand: false })}
            </aside>
          </div>
        ) : null}

        {/* Main workspace — only this column scrolls */}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(47,107,255,0.08),transparent_42%),linear-gradient(180deg,#ffffff_0%,#faf8f5_100%)]"
            aria-hidden
          />
          <header className="relative z-[1] flex flex-wrap items-center justify-between gap-3 border-b border-line/80 bg-white/70 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {!preview ? (
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-surface text-ink shadow-[var(--shadow-xs)] lg:hidden"
                  aria-label="Open navigation"
                  aria-expanded={mobileOpen}
                  onClick={() => setMobileOpen(true)}
                >
                  <Menu className="h-5 w-5" />
                </button>
              ) : null}
              <label className="relative hidden min-w-0 flex-1 sm:block md:max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search anything here..."
                  className="w-full rounded-full border border-line bg-paper px-10 py-2.5 text-sm text-ink shadow-[var(--shadow-xs)] outline-none transition placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:shadow-[var(--shadow-focus)]"
                  readOnly={preview}
                />
              </label>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <WlSafeLink
                to="/app/credits"
                className="hidden items-center gap-2.5 rounded-2xl border border-accent/20 bg-gradient-to-br from-accent-soft to-surface px-2.5 py-1.5 shadow-[var(--shadow-xs)] sm:flex"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-accent/20 bg-accent text-white shadow-[0_6px_14px_rgba(47,107,255,0.28)]">
                  <Coins className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="pr-1 text-left">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-accent">Credits</p>
                  <p className="text-sm font-bold tabular-nums text-ink">
                    {credits.isLoading ? "…" : (credits.data?.balance ?? 0)}
                  </p>
                </span>
              </WlSafeLink>
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink-soft shadow-[var(--shadow-xs)]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2.5 rounded-full border border-line bg-surface py-1 pl-1 pr-3 shadow-[var(--shadow-xs)]">
                <div className="grid h-9 w-9 place-items-center rounded-full border border-accent-strong/30 bg-accent text-xs font-bold text-white shadow-[0_4px_12px_rgba(47,107,255,0.28)]">
                  {initials(user?.fullName, user?.email)}
                </div>
                <div className="hidden min-w-0 sm:block">
                  <p className="truncate text-sm font-semibold text-ink">{user?.fullName || "Creator"}</p>
                  <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
                </div>
              </div>
              {!preview ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden md:inline-flex"
                  onClick={async () => {
                    await logout();
                    navigate("/login");
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              ) : null}
            </div>
          </header>

          <main className="relative z-[1] min-h-0 flex-1 overflow-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
            <h1 className="sr-only">{pageTitle}</h1>
            {preview ? previewChildren : <Outlet />}
          </main>
        </div>
      </div>
    </div>
  );
}
