import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Coins,
  Inbox,
  LayoutDashboard,
  Link2,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import { useAuth } from "@/app/auth-context";
import { Button } from "@/components/ui/button";
import { PLATFORM_LOGO_URL } from "@/lib/brand-assets";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", end: true, icon: LayoutDashboard },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/plans", label: "Plan credits", icon: Coins },
  { to: "/admin/credit-enquiries", label: "Credit enquiries", icon: Inbox },
  { to: "/admin/invites", label: "Invite links", icon: Link2 },
  { to: "/admin/jobs", label: "Jobs", icon: Briefcase },
  { to: "/admin/settings", label: "Settings", icon: Settings },
] as const;

/** Operator console — warm workspace paper with blue sidebar. */
export function AdminConsoleShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div
      className="flex h-dvh overflow-hidden bg-paper text-ink"
      data-testid="admin-console-shell"
    >
      <aside className="relative z-10 hidden h-full w-[260px] shrink-0 flex-col overflow-hidden bg-sidebar text-white lg:flex">
        <div
          className="pointer-events-none absolute -left-10 bottom-10 h-40 w-40 rounded-full bg-white/10 blur-2xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-8 top-24 h-28 w-28 rounded-full bg-[#93c5fd]/30 blur-2xl"
          aria-hidden
        />
        <div className="relative shrink-0 border-b border-white/15 px-5 py-5">
          <img
            src={PLATFORM_LOGO_URL}
            alt="AI Affiliate Suite"
            className="h-11 w-auto max-w-[12.5rem] object-contain"
          />
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
            Admin console
          </p>
        </div>

        <nav
          className="relative flex min-h-0 flex-1 flex-col gap-1 p-3"
          aria-label="Admin sections"
          data-testid="admin-sidebar-nav"
        >
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-medium transition",
                    isActive
                      ? "bg-white/15 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
                      : "text-white/70 hover:bg-white/10 hover:text-white",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-white" />
                    ) : null}
                    <span
                      className={cn(
                        "grid h-9 w-9 place-items-center rounded-xl border transition",
                        isActive
                          ? "border-white/30 bg-white/20 text-white"
                          : "border-white/15 bg-white/10 text-white/70 group-hover:text-white",
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="relative shrink-0 border-t border-white/15 p-4">
          <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 backdrop-blur-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
              Signed in
            </p>
            <p className="mt-1 truncate text-sm font-medium text-white">
              {user?.email}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full border-white/20 bg-white/15 text-white hover:bg-white/25"
              onClick={async () => {
                await logout();
                navigate("/admin/login", { replace: true });
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6 lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={PLATFORM_LOGO_URL}
              alt="AI Affiliate Suite"
              className="h-8 w-auto max-w-[9.5rem] object-contain"
            />
            <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await logout();
              navigate("/admin/login", { replace: true });
            }}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </header>

        <nav
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface p-2 lg:hidden"
          aria-label="Admin sections mobile"
        >
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                    isActive
                      ? "bg-accent-soft text-accent-strong"
                      : "text-ink-soft hover:bg-mist hover:text-ink",
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <main className="relative min-h-0 flex-1 overflow-auto bg-[linear-gradient(180deg,#ffffff_0%,#faf8f5_100%)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,_rgba(47,107,255,0.08),_transparent_60%)]"
            aria-hidden
          />
          <div className="relative mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
