import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Coins,
  FileText,
  Image,
  Mail,
  Mic2,
  PenLine,
  Shield,
  Sparkles,
  Video,
  Zap,
} from "lucide-react";
import { useAuth } from "@/app/auth-context";
import { useCredits } from "@/hooks/use-credits";
import { MetricCard } from "@/components/studio/metric-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CoinStack, DotGrid, HeroOrbit, WaveGraphic } from "@/components/ui/ui-graphics";
import { cn } from "@/lib/utils";

const modules = [
  {
    to: "/app/pages",
    title: "Pages",
    meta: "Landing pages",
    icon: FileText,
    tone: "from-[#dbe7ff] to-[#eef4ff] text-accent",
  },
  {
    to: "/app/voice",
    title: "Voice Training",
    meta: "Personal voice",
    icon: Mic2,
    tone: "from-[#ede9fe] to-[#f5f3ff] text-[#6d28d9]",
  },
  {
    to: "/app/videos",
    title: "Videos",
    meta: "Product videos",
    icon: Video,
    tone: "from-[#dcfce7] to-[#f0fdf4] text-ok",
  },
  {
    to: "/app/bonuses",
    title: "Bonuses",
    meta: "Offer bundles",
    icon: Sparkles,
    tone: "from-[#fef3c7] to-[#fffbeb] text-warn",
  },
  {
    to: "/app/thumbnails",
    title: "Thumbnails",
    meta: "Canvas export",
    icon: Image,
    tone: "from-[#ffe4e6] to-[#fff1f2] text-[#e11d48]",
  },
  {
    to: "/app/email",
    title: "Email",
    meta: "Lists & sends",
    icon: Mail,
    tone: "from-[#e0f2fe] to-[#f0f9ff] text-info",
  },
  {
    to: "/app/write",
    title: "Write",
    meta: "AI drafts",
    icon: PenLine,
    tone: "from-[#ffedd5] to-[#fff7ed] text-[#c2410c]",
  },
  {
    to: "/app/knowledge",
    title: "Knowledge",
    meta: "How-to guides",
    icon: BookOpen,
    tone: "from-[#e8efff] to-[#f8fafc] text-accent-strong",
  },
];

const weekBars = [42, 58, 36, 78, 64, 48, 55];

export function DashboardPage() {
  const { user } = useAuth();
  const credits = useCredits();
  const balance = credits.isLoading ? "…" : (credits.data?.balance ?? 0);
  const firstName = (user?.fullName || "Creator").split(" ")[0];

  return (
    <div className="grid gap-5">
      {/* Welcome hero */}
      <Card className="relative overflow-hidden border-accent/20 bg-gradient-to-br from-accent via-[#3b7bff] to-accent-strong p-0 text-white shadow-[0_20px_48px_rgba(47,107,255,0.28)]">
        <div className="pointer-events-none absolute inset-0 text-white/25" aria-hidden>
          <DotGrid />
        </div>
        <div className="pointer-events-none absolute -right-4 top-0 h-48 w-64 text-white/70 sm:h-56 sm:w-80" aria-hidden>
          <HeroOrbit />
        </div>
        <div className="relative grid gap-6 p-6 sm:p-7 lg:grid-cols-[1.35fr_0.65fr] lg:items-center">
          <div>
            <Badge className="border-white/25 bg-white/15 text-white">Workspace ready</Badge>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Welcome back, {firstName}
            </h2>
            <p className="mt-2 max-w-xl truncate text-sm text-white/80">
              Launch pages, videos, and offers from one studio hub.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/app/videos/new">
                <Button className="border border-white/20 bg-white text-accent hover:bg-white/95">
                  <Zap className="h-4 w-4" />
                  New video
                </Button>
              </Link>
              <Link to="/app/pages">
                <Button
                  variant="secondary"
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                >
                  Open pages
                </Button>
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-xs font-semibold text-white/70">Credits</p>
              <p className="mt-2 text-3xl font-extrabold tabular-nums">{balance}</p>
            </div>
            <div className="rounded-3xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-xs font-semibold text-white/70">Studios</p>
              <p className="mt-2 text-3xl font-extrabold tabular-nums">{modules.length}</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard highlight icon={Coins} label="Credits" value={balance} hint="Available now" />
        <MetricCard icon={Shield} label="Role" value={user?.role ?? "USER"} hint="Account type" />
        <MetricCard icon={Zap} label="Studios" value={modules.length} hint="Modules live" />
        <MetricCard icon={BookOpen} label="Knowledge" value="Guides" hint="Learn the suite" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
        <Card className="relative min-h-[280px] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 text-accent/20" aria-hidden>
            <DotGrid />
          </div>
          <div className="relative mb-5 flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-ink">Studio activity</p>
              <p className="text-sm text-ink-muted">This week</p>
            </div>
            <Badge tone="muted">Live pulse</Badge>
          </div>
          <div className="relative flex h-44 items-end justify-between gap-2.5 px-1">
            {weekBars.map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className={cn(
                    "w-full max-w-9 rounded-full border",
                    i === 3
                      ? "border-accent-strong/40 bg-gradient-to-t from-accent-strong to-accent shadow-[0_10px_22px_rgba(47,107,255,0.3)]"
                      : "border-accent/15 bg-gradient-to-t from-accent-soft to-[#f4f7ff]",
                  )}
                  style={{ height: `${h}%` }}
                />
                <span className="text-[10px] font-semibold text-ink-muted">{"SMTWTFS"[i]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="relative overflow-hidden border-accent/20 bg-gradient-to-br from-accent-soft via-surface to-mist">
          <div className="pointer-events-none absolute -right-3 top-0 h-32 w-32 text-accent/40" aria-hidden>
            <CoinStack />
          </div>
          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-surface px-2.5 py-1 text-[11px] font-semibold text-accent">
              <Coins className="h-3 w-3" />
              Credits wallet
            </div>
            <p className="text-5xl font-extrabold tracking-tight text-ink">{balance}</p>
            <p className="mt-1 text-sm text-ink-soft">Available across all studios</p>
          </div>
          <div className="relative mt-8 h-16 text-accent">
            <WaveGraphic />
          </div>
          <Link
            to="/app/credits"
            className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent"
          >
            View ledger <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      </div>

      {/* Studio launch grid — denser visual cards */}
      <div>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-ink">Studios</p>
            <p className="text-sm text-ink-muted">Pick a workspace and start creating</p>
          </div>
          <Link to="/app/knowledge">
            <Button size="sm" variant="secondary">
              Knowledge
            </Button>
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.to} to={mod.to} className="group">
                <Card className="h-full overflow-hidden p-0 transition group-hover:-translate-y-0.5 group-hover:border-accent/30 group-hover:shadow-[var(--shadow-md)]">
                  <div className={cn("relative h-28 overflow-hidden bg-gradient-to-br p-4", mod.tone)}>
                    <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-white/40 blur-xl" />
                    <span className="relative grid h-12 w-12 place-items-center rounded-2xl border border-white/60 bg-white/80 shadow-[var(--shadow-xs)]">
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink">{mod.title}</p>
                      <p className="truncate text-sm text-ink-muted">{mod.meta}</p>
                    </div>
                    <span className="grid h-8 w-8 place-items-center rounded-full border border-line bg-mist text-ink-soft transition group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
