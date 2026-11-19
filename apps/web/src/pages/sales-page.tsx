import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  FileText,
  Gift,
  Layers,
  MapPin,
  Mic2,
  PieChart,
  Play,
  Smartphone,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import {
  DEFAULT_ACCESS_REQUEST_EMAIL,
  type Plan,
  type PlanFeatures,
  type PlanTier,
} from "@aas/shared";
import { useBrand } from "@/app/brand-context";
import {
  WlBtnLabel,
  WlLogo,
  WlSafeLink,
  WlText,
  useWlEdit,
} from "@/components/whitelabel/wl-editable";
import { Button } from "@/components/ui/button";
import { PLATFORM_LOGO_URL } from "@/lib/brand-assets";
import { apiRequest } from "@/services/api";
import { cn } from "@/lib/utils";

const EMPOWER = [
  {
    title: "Seamless Collaboration",
    copy: "Invite Tier 1 creators, share workspaces, and keep menus separated by plan.",
    icon: Users,
  },
  {
    title: "Pages that convert",
    copy: "Build landing pages, preview privately, and publish when the offer is ready.",
    icon: FileText,
  },
  {
    title: "Voice & video studios",
    copy: "Train narration and finish product clips without leaving the workspace.",
    icon: Mic2,
  },
  {
    title: "Offer intelligence",
    copy: "See pages, clips, and sequences in one calm view so every launch stays aligned.",
    icon: PieChart,
  },
] as const;

const WORKFLOW = [
  {
    step: "01",
    title: "Claim your invite",
    copy: "Sign in with the invite you received — no public free-for-all.",
  },
  {
    step: "02",
    title: "Build the offer stack",
    copy: "Pages, voice, video, email, and bonuses stay aligned in one workspace.",
  },
  {
    step: "03",
    title: "Publish and iterate",
    copy: "Ship the offer, then refine pages, creatives, and follow-ups from the same hub.",
  },
] as const;

const STUDIO_NODES = [
  { label: "Pages", icon: FileText, tone: "from-[#dbeafe] to-[#bfdbfe]" },
  { label: "Voice", icon: Mic2, tone: "from-[#ede9fe] to-[#ddd6fe]" },
  { label: "Video", icon: Video, tone: "from-[#e0e7ff] to-[#c7d2fe]" },
  { label: "Bonuses", icon: Gift, tone: "from-[#fce7f3] to-[#fbcfe8]" },
] as const;

const APP_SUITE = [
  { value: "8+", label: "Connected studios" },
  { value: "1", label: "Unified workspace" },
  { value: "∞", label: "Campaigns you can ship" },
] as const;

type SalesPageProps = {
  preview?: boolean;
};

export function SalesPage({ preview = false }: SalesPageProps) {
  const brand = useBrand();
  const wl = useWlEdit();
  const [tier, setTier] = useState<PlanTier>("TIER1");
  const [accessForm, setAccessForm] = useState({
    name: "",
    email: "",
    phone: "",
    plan: "",
    message: "",
  });
  const plans = useQuery({
    queryKey: ["public-plans"],
    queryFn: () => apiRequest<{ plans: Plan[] }>("/api/plans"),
  });
  const accessEmail = useQuery({
    queryKey: ["public-access-request-email"],
    queryFn: () =>
      apiRequest<{ email: string }>("/api/public/access-request-email"),
  });

  const visiblePlans = useMemo(
    () => (plans.data?.plans ?? []).filter((p) => p.tier === tier),
    [plans.data?.plans, tier],
  );
  const allPlanOptions = useMemo(
    () =>
      (plans.data?.plans ?? []).map((plan) => ({
        value: plan.code,
        label: `${plan.name} (${plan.tier === "TIER1" ? "Tier 1" : "Tier 2"})`,
      })),
    [plans.data?.plans],
  );
  const fullBrandName = `${brand.brandName} ${brand.brandSubtitle}`.trim();
  const hasCustomHeadline = Boolean(brand.salesHeadline?.trim());
  const heroTitle =
    brand.salesHeadline || "Simplify. Automate. Scale Your Business.";
  const heroBody =
    brand.salesBody ||
    `${brand.brandName} helps teams build pages, automate voice and video, collaborate in real-time, and ship campaigns — faster than ever.`;
  const btn = (id: string, fallback: string) =>
    wl?.draft.menuLabels[`__btn.${id}`]?.trim() || fallback;
  const requestInbox =
    accessEmail.data?.email?.trim() || DEFAULT_ACCESS_REQUEST_EMAIL;

  const selectPlanForAccess = (planCode: string) => {
    setAccessForm((prev) => ({ ...prev, plan: planCode }));
  };

  const submitAccessRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const planLabel =
      allPlanOptions.find((p) => p.value === accessForm.plan)?.label ||
      accessForm.plan ||
      "Not specified";
    const subject = `Access request — ${accessForm.name.trim() || "New lead"}`;
    const body = [
      `Name: ${accessForm.name.trim()}`,
      `Email: ${accessForm.email.trim()}`,
      `Phone: ${accessForm.phone.trim()}`,
      `Needed plan: ${planLabel}`,
      "",
      "Message:",
      accessForm.message.trim() || "(none)",
      "",
      `— Sent from ${fullBrandName} sales page`,
    ].join("\n");
    const mailto = `mailto:${requestInbox}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
  };

  return (
    <div
      className="sales-page min-h-screen overflow-x-hidden"
      data-testid={preview ? "sales-page-preview" : "sales-page"}
    >
      <div className="sales-hero">
        <header className="relative z-20">
          <div className="sales-wrap relative flex h-[4.5rem] items-center justify-between gap-4">
            <WlSafeLink
              to="/"
              className="relative z-10 flex min-w-0 items-center rounded-2xl bg-[linear-gradient(180deg,#f8faff_0%,#ffffff_100%)] px-2.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.25)]"
              aria-label="AI Affiliate Suite"
            >
              <WlLogo
                src={brand.logoUrl || PLATFORM_LOGO_URL}
                alt="AI Affiliate Suite"
                className="h-9 w-auto max-w-[11.5rem] object-contain sm:h-10 sm:max-w-[13rem]"
              />
            </WlSafeLink>

            <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 text-[0.9rem] font-medium text-white/70 lg:flex">
              <WlSafeLink href="#features" className="hover:text-white">
                Product
              </WlSafeLink>
              <WlSafeLink href="#demos" className="hover:text-white">
                Solutions
              </WlSafeLink>
              <WlSafeLink href="#pricing" className="hover:text-white">
                Pricing
              </WlSafeLink>
              <WlSafeLink href="#testimonials" className="hover:text-white">
                Resources
              </WlSafeLink>
              <WlSafeLink href="#features" className="hover:text-white">
                Company
              </WlSafeLink>
            </nav>

            <div className="relative z-10 flex items-center gap-3">
              <WlSafeLink href="#access-request">
                <Button className="h-10 rounded-full border border-white/35 bg-transparent px-5 text-sm font-semibold text-white hover:bg-white/10">
                  <WlBtnLabel id="headerAccess">
                    {btn("headerAccess", "Get Access")}
                  </WlBtnLabel>
                </Button>
              </WlSafeLink>
              <WlSafeLink to="/login">
                <Button className="h-10 rounded-full border-0 bg-white px-5 text-sm font-semibold text-black hover:bg-white/95">
                  <WlBtnLabel id="headerLogin">
                    {btn("headerLogin", "Login")}
                  </WlBtnLabel>
                </Button>
              </WlSafeLink>
            </div>
          </div>
        </header>

        <section
          id="home"
          className="relative z-10 sales-wrap pb-0 pt-10 sm:pt-12 lg:pt-14"
        >
          <div>
            <div className="sales-hero-badge">
              <span aria-hidden>🚀</span>
              All-In-One SaaS Platform
              <span aria-hidden>🚀</span>
            </div>

            <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:gap-12">
              <div>
                {preview || hasCustomHeadline ? (
                  preview ? (
                    <WlText
                      field="salesHeadline"
                      as="h1"
                      className="font-display text-[clamp(2.5rem,5.5vw,4.35rem)] leading-[1.05] tracking-[-0.04em] text-white text-balance"
                      placeholder="Sales headline"
                    >
                      {heroTitle}
                    </WlText>
                  ) : (
                    <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.35rem)] leading-[1.05] tracking-[-0.04em] text-white text-balance">
                      {heroTitle}
                    </h1>
                  )
                ) : (
                  <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.35rem)] leading-[1.05] tracking-[-0.04em]">
                    <span className="block text-white sm:whitespace-nowrap">
                      Simplify. Automate.
                    </span>
                    <span className="sales-hero-line block sm:whitespace-nowrap">
                      Scale Your Business.
                    </span>
                    <span className="block text-white sm:whitespace-nowrap">
                      All in One Platform.
                    </span>
                  </h1>
                )}
              </div>

              <div className="lg:pb-2">
                {preview ? (
                  <WlText
                    field="salesBody"
                    as="p"
                    multiline
                    className="max-w-md text-[0.98rem] leading-relaxed text-white/65"
                    placeholder="Sales supporting text"
                  >
                    {heroBody}
                  </WlText>
                ) : (
                  <p className="max-w-md text-[0.98rem] leading-relaxed text-white/65">
                    {heroBody}
                  </p>
                )}
                <div className="mt-7 flex flex-wrap items-center gap-5">
                  <WlSafeLink href="#access-request">
                    <Button className="h-12 rounded-full border-0 bg-white px-7 text-[0.95rem] font-bold text-black shadow-[0_0_40px_rgba(167,139,250,0.35)] hover:bg-white/95">
                      <WlBtnLabel id="heroAccess">
                        {btn("heroAccess", "Get Access")}
                      </WlBtnLabel>
                    </Button>
                  </WlSafeLink>
                </div>
              </div>
            </div>
          </div>

          <div className="sales-glass relative z-20 mt-14 translate-y-8 overflow-hidden rounded-[1.75rem] p-3 sm:mt-16 sm:translate-y-10 sm:p-4">
            <div className="overflow-hidden rounded-[1.25rem] bg-[#0b1224]">
              <HeroProductStrip brandName={brand.brandName} />
            </div>
          </div>
        </section>
      </div>

      <section id="features" className="sales-mesh sales-section !pt-24 sm:!pt-28">
        <div className="sales-wrap relative">
          <div className="sales-orb -left-16 top-10 h-56 w-56 bg-[#93c5fd]/50" />
          <div className="sales-orb -right-10 top-40 h-64 w-64 bg-[#c4b5fd]/40" />
          <div className="relative mx-auto max-w-3xl text-center">
            <p className="sales-kicker">
              <Sparkles className="h-3.5 w-3.5" />
              Core platform
            </p>
            <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3.1rem)] leading-[1.1] text-balance">
              {preview ? (
                <>
                  Everything your team needs inside{" "}
                  <WlText field="brandName" as="span" placeholder="Brand">
                    {brand.brandName}
                  </WlText>
                </>
              ) : (
                <>Everything your team needs inside {brand.brandName}</>
              )}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[var(--sales-soft)]">
              Four studios that stay connected — so campaigns stop living across
              five disconnected tools.
            </p>
          </div>
          <div className="relative mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {EMPOWER.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="sales-glass-light rounded-[1.6rem] p-6 sm:p-7"
                >
                  <span className="sales-icon-blob grid h-12 w-12 place-items-center rounded-2xl text-white">
                    <Icon className="h-5 w-5" strokeWidth={2} />
                  </span>
                  <h3 className="mt-5 text-[1.05rem] font-extrabold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--sales-soft)]">
                    {item.copy}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="system" className="sales-mesh sales-section">
        <div className="sales-wrap relative">
          <div className="sales-orb -left-16 top-10 h-64 w-64 bg-[#c4b5fd]/40" />
          <div className="sales-orb right-0 bottom-0 h-72 w-72 bg-[#93c5fd]/35" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
            <div>
              <p className="sales-kicker">
                <Sparkles className="h-3.5 w-3.5" />
                Connected system
              </p>
              <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3.1rem)] leading-[1.1] text-balance">
                One glowing core. Every studio in orbit.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-[var(--sales-soft)]">
                Pages, voice, video, and bonuses don’t live in separate tabs —
                they share one workspace pulse so every campaign stays aligned
                from draft to publish.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {STUDIO_NODES.map((node) => {
                  const Icon = node.icon;
                  return (
                    <span
                      key={node.label}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border border-white/70 bg-gradient-to-br px-3.5 py-2 text-sm font-bold text-[var(--sales-ink)] shadow-sm backdrop-blur",
                        node.tone,
                      )}
                    >
                      <Icon className="h-4 w-4 text-[var(--sales-blue)]" />
                      {node.label}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-lg">
              <div className="sales-ring inset-6" />
              <div className="sales-ring inset-16 opacity-60" />
              <div className="sales-graphic-frame sales-float-soft aspect-square overflow-hidden">
                <img
                  src="/marketing/sales-graphic-network.jpg"
                  alt=""
                  className="scale-[1.02]"
                />
              </div>
              <div className="sales-glass-light absolute -left-3 top-8 rounded-2xl px-3 py-2 text-xs font-bold shadow-lg sm:-left-6">
                Live sync
              </div>
              <div className="sales-glass-light absolute -right-2 bottom-10 rounded-2xl px-3 py-2 text-xs font-bold shadow-lg sm:-right-4">
                Shared studios
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sales-mesh-dark text-white">
        <div className="sales-wrap sales-section relative">
          <div className="sales-orb left-1/4 top-0 h-48 w-48 bg-[#6366f1]/40" />
          <div className="sales-orb right-10 bottom-10 h-56 w-56 bg-[#2f6bff]/35" />
          <div className="relative mx-auto max-w-2xl text-center">
            <p className="sales-kicker !border-white/15 !bg-white/10 !text-[#c4b5fd]">
              Workflow
            </p>
            <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-balance">
              From invite to live offer in one path
            </h2>
          </div>
          <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
            {WORKFLOW.map((item, index) => (
              <li
                key={item.step}
                className="sales-glass-dark relative rounded-[1.6rem] p-7"
              >
                <div className="flex items-center justify-between">
                  <p className="font-display text-4xl text-white/20">
                    {item.step}
                  </p>
                  {index < WORKFLOW.length - 1 ? (
                    <ArrowRight className="hidden h-4 w-4 text-white/30 md:block" />
                  ) : null}
                </div>
                <h3 className="mt-5 text-xl font-extrabold tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">
                  {item.copy}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="workspace-preview" className="sales-mesh sales-section">
        <div className="sales-wrap relative">
          <div className="sales-orb left-10 top-0 h-56 w-56 bg-[#93c5fd]/40" />
          <div className="sales-orb right-0 bottom-10 h-64 w-64 bg-[#a78bfa]/30" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
            <div className="sales-graphic-frame relative order-2 overflow-hidden lg:order-1">
              <img
                src="/marketing/sales-graphic-dashboard.jpg"
                alt={`${brand.brandName} workspace preview`}
                className="min-h-[260px] object-cover sm:min-h-[320px]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1224]/35 via-transparent to-transparent" />
              <div className="sales-glass absolute bottom-4 left-4 right-4 rounded-2xl px-4 py-3 text-left text-white sm:left-6 sm:right-auto sm:max-w-xs">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
                  Workspace preview
                </p>
                <p className="mt-1 text-sm font-bold">
                  Campaign overview with live studio signals
                </p>
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <p className="sales-kicker">
                <BarChart3 className="h-3.5 w-3.5" />
                Visual command
              </p>
              <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3.1rem)] leading-[1.1] text-balance">
                A workspace that feels like a product, not a spreadsheet.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--sales-soft)]">
                Soft glass panels, live studio signals, and campaign health in
                one calm surface — so operators can move from idea to offer
                without losing context.
              </p>
              <ul className="mt-8 space-y-3">
                {[
                  "Glanceable campaign health and studio status",
                  "Studios grouped the way offers actually ship",
                  "Premium depth without noisy dashboards",
                ].map((item) => (
                  <li
                    key={item}
                    className="sales-glass-light flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold"
                  >
                    <span className="sales-grad-fill grid h-8 w-8 place-items-center rounded-full text-white">
                      <Check className="h-4 w-4" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="demos" className="sales-mesh sales-section">
        <div className="sales-wrap relative">
          <div className="sales-orb -left-20 top-24 h-72 w-72 bg-[#a5b4fc]/45" />
          <div className="sales-orb -right-16 bottom-10 h-64 w-64 bg-[#93c5fd]/40" />
          <div className="relative mx-auto max-w-3xl text-center">
            <p className="sales-kicker">
              <Layers className="h-3.5 w-3.5" />
              Product tour
            </p>
            <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3.1rem)] leading-[1.1] text-balance">
              Explore how{" "}
              <span className="sales-grad-text">{brand.brandName}</span>{" "}
              simplifies your operations
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-[var(--sales-soft)]">
              A calm control surface for studios, seats, and campaigns — designed
              to feel premium the moment you open it.
            </p>
          </div>

          <div className="relative mt-14 grid gap-5 lg:grid-cols-12">
            <article className="sales-glass-light overflow-hidden rounded-[1.75rem] p-6 sm:p-8 lg:col-span-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-extrabold tracking-tight">
                    Centralized Control Panel
                  </h3>
                  <p className="mt-2 text-sm text-[var(--sales-soft)]">
                    One dashboard for pages, studios, and campaign activity.
                  </p>
                </div>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/70 text-[var(--sales-blue)] shadow-sm">
                  <BarChart3 className="h-5 w-5" />
                </span>
              </div>
              <div className="mt-6 overflow-hidden rounded-2xl border border-white/60 bg-white/50 shadow-inner">
                <MiniDash />
              </div>
            </article>

            <article className="sales-glass-light overflow-hidden rounded-[1.75rem] p-6 sm:p-8 lg:col-span-5">
              <h3 className="text-xl font-extrabold tracking-tight">
                Seamless Teamwork
              </h3>
              <p className="mt-2 text-sm text-[var(--sales-soft)]">
                Agency seats keep Tier 1 creators organized under one workspace.
              </p>
              <div className="relative mt-6 flex min-h-[240px] items-center justify-center overflow-hidden rounded-2xl border border-white/50 bg-[linear-gradient(160deg,rgba(239,246,255,0.9),rgba(224,231,255,0.75))]">
                <svg
                  className="absolute inset-0 h-full w-full opacity-50"
                  viewBox="0 0 400 220"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M40 120 C80 80, 120 70, 160 95 S240 150, 280 110 S340 60, 380 90"
                    stroke="#93c5fd"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M20 150 C70 140, 110 160, 150 140 S230 90, 290 130 S350 170, 390 150"
                    stroke="#bfdbfe"
                    strokeWidth="1.25"
                  />
                  <ellipse
                    cx="200"
                    cy="110"
                    rx="150"
                    ry="70"
                    stroke="#93c5fd"
                    strokeWidth="1"
                    opacity="0.45"
                  />
                </svg>
                {[
                  { top: "22%", left: "28%" },
                  { top: "38%", left: "58%" },
                  { top: "58%", left: "42%" },
                  { top: "30%", left: "72%" },
                ].map((pos, i) => (
                  <span
                    key={i}
                    className="absolute grid h-9 w-9 place-items-center rounded-full border border-white/80 bg-white/80 text-[var(--sales-blue)] shadow-lg backdrop-blur"
                    style={{ top: pos.top, left: pos.left }}
                  >
                    <MapPin className="h-4 w-4" />
                  </span>
                ))}
                <Building2 className="absolute bottom-4 right-4 h-8 w-8 text-[var(--sales-blue)]/30" />
              </div>
            </article>

            <article className="sales-glass-light rounded-[1.75rem] p-6 sm:p-7 lg:col-span-4">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/70 text-[var(--sales-blue)] shadow-sm">
                <Layers className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-extrabold">Automate Repetitive Tasks</h3>
              <p className="mt-2 text-sm text-[var(--sales-soft)]">
                Package bonuses and follow-ups that stay aligned with each campaign.
              </p>
              <div className="mt-5 space-y-2">
                {["Bonus bundle", "Email sequence", "Thumbnail set"].map((row) => (
                  <div
                    key={row}
                    className="flex items-center gap-2 rounded-xl border border-white/60 bg-white/55 px-3 py-2.5 text-xs font-semibold text-[var(--sales-soft)] backdrop-blur"
                  >
                    <Gift className="h-3.5 w-3.5 text-[var(--sales-blue)]" />
                    {row}
                  </div>
                ))}
              </div>
            </article>

            <article className="sales-glass-light rounded-[1.75rem] p-6 sm:p-7 lg:col-span-4">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/70 text-[var(--sales-blue)] shadow-sm">
                <BarChart3 className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-extrabold">Actionable Insights</h3>
              <p className="mt-2 text-sm text-[var(--sales-soft)]">
                Track studio activity and campaign progress without leaving the hub.
              </p>
              <div className="mt-5 flex h-28 items-end gap-1.5 rounded-xl border border-white/60 bg-white/45 px-3 pb-3 pt-4 backdrop-blur">
                {[35, 55, 40, 75, 50, 90, 65, 80].map((h, i) => (
                  <div
                    key={i}
                    className="sales-grad-fill flex-1 rounded-t-md"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </article>

            <article className="sales-glass-light rounded-[1.75rem] p-6 sm:p-7 lg:col-span-4">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/70 text-[var(--sales-blue)] shadow-sm">
                <Smartphone className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-extrabold">Work on the Go</h3>
              <p className="mt-2 text-sm text-[var(--sales-soft)]">
                Responsive studios for pages, email, and offers on any screen.
              </p>
              <div className="mx-auto mt-5 w-[7.25rem] rounded-[1.35rem] border-[3px] border-[var(--sales-navy)]/90 bg-white/80 p-1.5 shadow-lg backdrop-blur">
                <div className="rounded-[1rem] bg-[var(--sales-navy)] p-2.5 text-[8px] text-white">
                  <p className="font-bold">{brand.brandName}</p>
                  <div className="mt-2 space-y-1.5">
                    <div className="h-1.5 rounded bg-white/30" />
                    <div className="h-1.5 w-2/3 rounded bg-white/20" />
                    <div className="mt-2 h-10 rounded-lg bg-[var(--sales-blue)]/85" />
                    <div className="h-1.5 w-1/2 rounded bg-white/20" />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="testimonials" className="sales-mesh-dark text-white">
        <div className="sales-wrap sales-section relative">
          <div className="sales-orb left-10 top-10 h-52 w-52 bg-[#818cf8]/40" />
          <div className="sales-orb right-0 bottom-0 h-64 w-64 bg-[#2f6bff]/30" />
          <div className="relative grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-stretch">
            <blockquote className="sales-glass-dark rounded-[1.85rem] p-8 sm:p-10">
              <Sparkles className="h-7 w-7 text-[#c4b5fd]" />
              <p className="mt-5 font-display text-[clamp(1.55rem,3.2vw,2.35rem)] leading-snug text-balance">
                “We finally stopped bouncing between page builders, voice tools,
                and email apps. Everything for an offer lives in one workspace.”
              </p>
              <footer className="mt-8 flex items-center gap-3 text-sm text-white/65">
                <span className="sales-grad-fill grid h-11 w-11 place-items-center rounded-full text-sm font-bold text-white">
                  JH
                </span>
                <span>
                  <span className="block font-bold text-white">Jordan Hale</span>
                  Product Manager
                </span>
              </footer>
            </blockquote>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-1 sm:gap-4">
              {[
                { value: "250K+", label: "Campaign assets" },
                { value: "4.9+", label: "Operator rating" },
                { value: "99%", label: "Invite delivery" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="sales-glass-dark rounded-[1.35rem] px-4 py-6 text-center"
                >
                  <p className="font-display text-[clamp(1.6rem,3.5vw,2.5rem)] text-[#93c5fd]">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/50">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="app-suite" className="sales-mesh sales-section">
        <div className="sales-wrap relative">
          <div className="sales-orb -left-10 top-20 h-64 w-64 bg-[#a5b4fc]/40" />
          <div className="sales-orb right-10 bottom-0 h-56 w-56 bg-[#93c5fd]/45" />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/60 bg-white/40 p-6 shadow-[0_30px_80px_rgba(47,107,255,0.12)] backdrop-blur-xl sm:p-8 lg:p-10">
            <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="sales-kicker">
                  <Sparkles className="h-3.5 w-3.5" />
                  Application suite
                </p>
                <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-balance">
                  Every studio your offer needs — in one glowing surface.
                </h2>
                <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--sales-soft)]">
                  Build pages, train voice, finish video, and package bonuses
                  without hopping tools. The suite keeps each campaign thread
                  visible from draft to publish.
                </p>
                <div className="mt-8 grid grid-cols-3 gap-3">
                  {APP_SUITE.map((item) => (
                    <div
                      key={item.label}
                      className="sales-glass-light rounded-2xl px-3 py-4 text-center"
                    >
                      <p className="font-display text-2xl text-[var(--sales-blue)] sm:text-3xl">
                        {item.value}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sales-muted)]">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative">
                <div className="sales-graphic-frame sales-float-soft overflow-hidden">
                  <img
                    src="/marketing/sales-graphic-app-suite.jpg"
                    alt={`${brand.brandName} application suite`}
                    className="min-h-[240px] object-cover sm:min-h-[300px]"
                  />
                </div>
                <div className="sales-glass-light absolute -bottom-4 left-6 right-6 rounded-2xl px-4 py-3 text-center text-sm font-bold shadow-xl sm:left-10 sm:right-10">
                  Pages · Voice · Video · Bonuses
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="sales-mesh sales-section">
        <div className="sales-wrap relative">
          <div className="sales-orb left-0 top-20 h-60 w-60 bg-[#bfdbfe]/50" />
          <div className="sales-orb right-10 top-0 h-52 w-52 bg-[#ddd6fe]/45" />
          <div className="relative mx-auto max-w-2xl text-center">
            <p className="sales-kicker">Pricing</p>
            <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3.1rem)] leading-[1.1]">
              Choose the Perfect Plan
            </h2>
            <p className="mt-3 text-[var(--sales-soft)]">
              Pick a tier, then a plan. Credits are included one-time on signup.
            </p>
            <div
              className="sales-glass-light mx-auto mt-8 flex w-fit rounded-full p-1.5"
              role="tablist"
              data-testid="plan-tier-menu"
            >
              {(
                [
                  { id: "TIER1", label: "Tier 1 · Creators" },
                  { id: "TIER2", label: "Tier 2 · Agencies" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tier === tab.id}
                  data-testid={`plan-tier-${tab.id}`}
                  onClick={() => setTier(tab.id)}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-bold transition",
                    tier === tab.id
                      ? "sales-btn-grad text-white"
                      : "text-[var(--sales-soft)]",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-12" data-testid="plan-tier-panel">
            {plans.isLoading && visiblePlans.length === 0 ? (
              <p className="text-center text-sm text-[var(--sales-muted)]">
                Loading plans…
              </p>
            ) : visiblePlans.length === 0 ? (
              <p className="text-center text-sm text-[var(--sales-muted)]">
                No plans in this tier yet.
              </p>
            ) : (
              <div
                className={cn(
                  "mx-auto grid max-w-5xl gap-5",
                  visiblePlans.length >= 3
                    ? "lg:grid-cols-3"
                    : visiblePlans.length === 2
                      ? "md:grid-cols-2"
                      : "md:max-w-md",
                )}
              >
                {visiblePlans.map((plan, index) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    featured={index === Math.min(1, visiblePlans.length - 1)}
                    onRequestAccess={() => selectPlanForAccess(plan.code)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="sales-wrap pb-10">
        <div className="sales-mesh-dark relative overflow-hidden rounded-[2rem] px-6 py-14 text-center text-white sm:px-12 sm:py-16">
          <div className="sales-orb -left-8 top-0 h-48 w-48 bg-[#818cf8]/50" />
          <div className="sales-orb -right-6 bottom-0 h-56 w-56 bg-[#2f6bff]/45" />
          <div className="sales-glass-dark relative mx-auto max-w-2xl rounded-[1.75rem] px-6 py-10 sm:px-10">
            <p className="sales-kicker !border-white/15 !bg-white/10 !text-[#c4b5fd]">
              Get access
            </p>
            <h2 className="mt-5 font-display text-[clamp(1.75rem,3.6vw,2.7rem)] leading-tight">
              Ready to Streamline Your Affiliate Workflow?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-white/70 sm:text-base">
              Tell us what you need — we will follow up with the right invite and
              plan for your team.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <WlSafeLink href="#access-request">
                <Button className="h-12 rounded-full bg-white px-8 font-bold text-[var(--sales-blue)] shadow-[0_0_40px_rgba(147,197,253,0.35)] hover:bg-white/95">
                  <WlBtnLabel id="ctaAccess">
                    {btn("ctaAccess", "Get Access")}
                  </WlBtnLabel>
                </Button>
              </WlSafeLink>
            </div>
          </div>
        </div>
      </section>

      <section id="access-request" className="sales-mesh sales-section">
        <div className="sales-wrap relative">
          <div className="sales-orb left-0 top-10 h-56 w-56 bg-[#93c5fd]/45" />
          <div className="sales-orb right-10 bottom-0 h-64 w-64 bg-[#c4b5fd]/35" />
          <div className="relative mx-auto max-w-3xl">
            <div className="text-center">
              <p className="sales-kicker">Request access</p>
              <h2 className="mt-5 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-balance">
                Share a few details and we will reach out
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-base text-[var(--sales-soft)]">
                Submitting opens your email app with a prefilled message to our
                access inbox.
              </p>
            </div>

            <form
              className="sales-glass-light mt-10 grid gap-4 rounded-[1.85rem] p-6 sm:p-8"
              onSubmit={submitAccessRequest}
              data-testid="access-request-form"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm">
                  <span className="font-semibold text-[var(--sales-ink)]">
                    Name
                  </span>
                  <input
                    required
                    name="name"
                    value={accessForm.name}
                    onChange={(e) =>
                      setAccessForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    placeholder="Your full name"
                    className="rounded-2xl border border-white/70 bg-white/70 px-3.5 py-2.5 outline-none transition focus:border-[var(--sales-blue)]"
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-semibold text-[var(--sales-ink)]">
                    Email
                  </span>
                  <input
                    required
                    type="email"
                    name="email"
                    value={accessForm.email}
                    onChange={(e) =>
                      setAccessForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="you@company.com"
                    className="rounded-2xl border border-white/70 bg-white/70 px-3.5 py-2.5 outline-none transition focus:border-[var(--sales-blue)]"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm">
                  <span className="font-semibold text-[var(--sales-ink)]">
                    Phone number
                  </span>
                  <input
                    required
                    type="tel"
                    name="phone"
                    value={accessForm.phone}
                    onChange={(e) =>
                      setAccessForm((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                    placeholder="+1 555 000 0000"
                    className="rounded-2xl border border-white/70 bg-white/70 px-3.5 py-2.5 outline-none transition focus:border-[var(--sales-blue)]"
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-semibold text-[var(--sales-ink)]">
                    Needed plan
                  </span>
                  <select
                    required
                    name="plan"
                    value={accessForm.plan}
                    onChange={(e) =>
                      setAccessForm((prev) => ({
                        ...prev,
                        plan: e.target.value,
                      }))
                    }
                    className="rounded-2xl border border-white/70 bg-white/70 px-3.5 py-2.5 outline-none transition focus:border-[var(--sales-blue)]"
                  >
                    <option value="" disabled>
                      Select a plan
                    </option>
                    {allPlanOptions.map((plan) => (
                      <option key={plan.value} value={plan.value}>
                        {plan.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="grid gap-1.5 text-sm">
                <span className="font-semibold text-[var(--sales-ink)]">
                  Message
                </span>
                <textarea
                  required
                  name="message"
                  rows={4}
                  value={accessForm.message}
                  onChange={(e) =>
                    setAccessForm((prev) => ({
                      ...prev,
                      message: e.target.value,
                    }))
                  }
                  placeholder="Tell us about your team, offer, or timeline…"
                  className="resize-y rounded-2xl border border-white/70 bg-white/70 px-3.5 py-2.5 outline-none transition focus:border-[var(--sales-blue)]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-[var(--sales-muted)]">
                  Sends to {requestInbox}
                </p>
                <Button
                  type="submit"
                  className="sales-btn-grad h-11 rounded-full border-0 px-7 font-bold"
                >
                  Request access
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <footer className="relative overflow-hidden border-t border-[var(--sales-line)] bg-[linear-gradient(180deg,#f8faff_0%,#ffffff_100%)]">
        <div className="sales-orb -left-10 top-0 h-40 w-40 bg-[#bfdbfe]/35" />
        <div className="sales-wrap relative grid gap-10 py-14 md:grid-cols-3">
          <div>
            <WlLogo
              src={brand.logoUrl || PLATFORM_LOGO_URL}
              alt="AI Affiliate Suite"
              className="h-12 w-auto max-w-[14rem] object-contain"
            />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--sales-soft)]">
              Invite-only affiliate studios for pages, voice, video, email, and
              offers.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--sales-muted)]">
              Product
            </p>
            <div className="mt-4 grid gap-2.5 text-sm font-semibold text-[var(--sales-soft)]">
              <WlSafeLink href="#features" className="hover:text-[var(--sales-ink)]">
                Features
              </WlSafeLink>
              <WlSafeLink href="#demos" className="hover:text-[var(--sales-ink)]">
                Demos
              </WlSafeLink>
              <WlSafeLink href="#pricing" className="hover:text-[var(--sales-ink)]">
                <WlBtnLabel id="footerPlans">
                  {btn("footerPlans", "Pricing")}
                </WlBtnLabel>
              </WlSafeLink>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--sales-muted)]">
              Access
            </p>
            <div className="mt-4 grid gap-2.5 text-sm font-semibold text-[var(--sales-soft)]">
              <WlSafeLink to="/login" className="hover:text-[var(--sales-ink)]">
                <WlBtnLabel id="footerWorkspace">
                  {btn("footerWorkspace", "Workspace")}
                </WlBtnLabel>
              </WlSafeLink>
              <WlSafeLink
                href="#access-request"
                className="hover:text-[var(--sales-ink)]"
              >
                <WlBtnLabel id="footerAccess">
                  {btn("footerAccess", "Get Access")}
                </WlBtnLabel>
              </WlSafeLink>
            </div>
          </div>
        </div>
        <div className="sales-wrap border-t border-[var(--sales-line)]/80 py-5 text-xs text-[var(--sales-muted)]">
          © {new Date().getFullYear()} {fullBrandName}
        </div>
      </footer>
    </div>
  );
}

function HeroProductStrip({ brandName }: { brandName: string }) {
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[11rem_1fr] sm:p-5">
      <aside className="rounded-2xl bg-[var(--sales-blue)] p-4 text-[11px] font-semibold text-white">
        <p className="text-sm font-bold">{brandName}</p>
        <div className="mt-4 space-y-1.5">
          {["Overview", "Pages", "Voice", "Videos", "Email"].map((item, i) => (
            <div
              key={item}
              className={cn(
                "rounded-lg px-2.5 py-2",
                i === 0 ? "bg-white/20" : "bg-white/5",
              )}
            >
              {item}
            </div>
          ))}
        </div>
      </aside>
      <div className="rounded-2xl bg-[#111827] p-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
              Workspace
            </p>
            <p className="mt-1 text-lg font-extrabold">Campaign overview</p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-[#93c5fd]">
            All studios live
          </span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {["12 pages", "8 videos", "1.2k emails"].map((stat) => (
            <div
              key={stat}
              className="rounded-xl bg-white/5 px-3 py-4 text-center text-[11px] font-bold text-white/75"
            >
              {stat}
            </div>
          ))}
        </div>
        <div className="mt-3 flex h-24 items-end gap-1.5 rounded-xl bg-white/5 px-3 pb-3 pt-4">
          {[40, 65, 45, 80, 55, 90, 70, 60, 75].map((h, i) => (
            <div
              key={i}
              className="sales-grad-fill flex-1 rounded-t-md"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function MiniDash() {
  return (
    <div className="grid min-h-[200px] grid-cols-[5.5rem_1fr]">
      <div className="bg-[var(--sales-blue)] p-2.5 text-[8px] font-semibold text-white">
        <div className="mb-3 h-2.5 w-12 rounded bg-white/40" />
        <div className="space-y-1.5">
          <div className="h-6 rounded-md bg-white/25" />
          <div className="h-6 rounded-md bg-white/10" />
          <div className="h-6 rounded-md bg-white/10" />
          <div className="h-6 rounded-md bg-white/10" />
        </div>
      </div>
      <div className="space-y-2.5 p-3.5">
        <div className="h-3 w-28 rounded bg-[var(--sales-line)]" />
        <div className="grid grid-cols-3 gap-2">
          <div className="h-14 rounded-xl bg-white shadow-sm" />
          <div className="h-14 rounded-xl bg-white shadow-sm" />
          <div className="h-14 rounded-xl bg-white shadow-sm" />
        </div>
        <div className="h-20 rounded-xl bg-white shadow-sm" />
      </div>
    </div>
  );
}

function PlanCard({
  plan,
  featured = false,
  onRequestAccess,
}: {
  plan: Plan;
  featured?: boolean;
  onRequestAccess?: () => void;
}) {
  const bullets = featureBullets(plan, plan.features);

  return (
    <div
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[1.6rem] p-7",
        featured ? "sales-plan-featured" : "sales-glass-light",
      )}
    >
      {featured ? (
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">
          Best value
        </p>
      ) : null}
      <p
        className={cn(
          "text-xs font-bold uppercase tracking-[0.14em]",
          featured ? "text-white/70" : "text-[var(--sales-blue)]",
        )}
      >
        {plan.code}
      </p>
      <p className="mt-2 text-2xl font-extrabold tracking-tight">{plan.name}</p>
      <p
        className={cn(
          "mt-2 text-sm leading-relaxed",
          featured ? "text-white/80" : "text-[var(--sales-soft)]",
        )}
      >
        {plan.description}
      </p>
      <p className="mt-6 text-4xl font-extrabold tabular-nums">
        {plan.monthlyCredits.toLocaleString()}
      </p>
      <p
        className={cn(
          "mt-1 text-sm font-semibold",
          featured ? "text-white/70" : "text-[var(--sales-muted)]",
        )}
      >
        included credits · one-time
      </p>
      <ul
        className={cn(
          "mt-6 flex-1 space-y-2.5 text-sm",
          featured ? "text-white/85" : "text-[var(--sales-soft)]",
        )}
      >
        {bullets.map((item) => (
          <li key={item} className="flex gap-2">
            <Check
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                featured ? "text-white" : "text-[var(--sales-blue)]",
              )}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <WlSafeLink
        href="#access-request"
        className="mt-7 block"
        onClick={onRequestAccess}
      >
        <Button
          className={cn(
            "h-11 w-full rounded-full font-bold",
            featured
              ? "bg-white text-[var(--sales-blue)] hover:bg-white/95"
              : "sales-btn-grad border-0",
          )}
        >
          Get Access
        </Button>
      </WlSafeLink>
    </div>
  );
}

function featureBullets(plan: Plan, features: PlanFeatures | null): string[] {
  const items: string[] = [];
  if (plan.allowsSubUsers) {
    items.push(`Up to ${plan.seatLimit ?? "∞"} Tier-1 seats`);
  } else {
    items.push("Single-user workspace");
  }
  if (features) {
    items.push(
      features.maxPages == null
        ? "Unlimited pages"
        : `Up to ${features.maxPages} pages`,
    );
    items.push(
      features.maxVideos == null
        ? "Unlimited videos"
        : `Up to ${features.maxVideos} videos`,
    );
    items.push(
      features.voiceTraining
        ? "Voice training included"
        : "Voice training not included",
    );
    items.push(
      features.emailAutomation
        ? "Email automation included"
        : "Email automation not included",
    );
  }
  items.push("Invite-only onboarding");
  return items;
}
