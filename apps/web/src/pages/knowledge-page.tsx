import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Globe2,
  Lightbulb,
  Mail,
  Mic2,
  PenLine,
  Sparkles,
  Video,
  Zap,
} from "lucide-react";
import { PageHeader } from "@/components/studio/page-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Guide = {
  id: string;
  title: string;
  tease: string;
  minutes: string;
  icon: typeof BookOpen;
  steps: string[];
  tip: string;
  cta?: { label: string; to: string };
};

const GUIDES: Guide[] = [
  {
    id: "start",
    title: "Your first win in 10 minutes",
    tease: "From blank workspace to a shareable offer page.",
    minutes: "10 min",
    icon: Zap,
    steps: [
      "Open Pages and create a blank page — or use Instant Page with a product URL.",
      "Swap the headline, proof, and button link for your affiliate offer.",
      "Hit Publish, connect WordPress, and deploy the page live.",
      "Share the WordPress URL or preview link with your audience.",
    ],
    tip: "Start with Instant Page if you already have a product URL. It builds the skeleton so you only edit the truth.",
    cta: { label: "Open Pages", to: "/app/pages" },
  },
  {
    id: "pages",
    title: "Landing pages that convert",
    tease: "Drag blocks, upload images, ship a clean offer page.",
    minutes: "8 min",
    icon: FileText,
    steps: [
      "Drag components from the left panel onto the canvas (or click to add).",
      "Click any block to edit copy, links, and styles in the right panel.",
      "Upload images for Image / Bonus blocks instead of hunting for URLs.",
      "Use View for a draft preview; use Publish to push to WordPress.",
    ],
    tip: "One job per section. Hero → proof → offer → urgency → FAQ → CTA. Don’t stack three CTAs fighting each other.",
    cta: { label: "Build a page", to: "/app/pages" },
  },
  {
    id: "wordpress",
    title: "Publish through WordPress",
    tease: "Connect once. Redeploy updates to the same WP page.",
    minutes: "5 min",
    icon: Globe2,
    steps: [
      "In WordPress: Users → Profile → Application Passwords → create one.",
      "In the page builder, click Publish → Connect site.",
      "Paste site URL, username, and the application password (not your login password).",
      "Choose Publish live — Medlio creates or updates the WordPress page.",
    ],
    tip: "Re-publishing the same Medlio page updates the same WordPress page. Keep one source of truth.",
  },
  {
    id: "write",
    title: "Write copy that sells the click",
    tease: "Emails, headlines, ads, and reviews — editable drafts in seconds.",
    minutes: "6 min",
    icon: PenLine,
    steps: [
      "Pick a topic: Email, Description, Post, Headlines, Ad Copy, or Review.",
      "Describe the offer in plain language. Add audience if you know it.",
      "Generate, then rewrite anything that feels off-brand.",
      "Never invent prices, guarantees, or testimonials — use [VERIFY] notes.",
    ],
    tip: "Headlines + Ad Copy are the fastest path from blank screen to paid-traffic tests.",
    cta: { label: "Open Write", to: "/app/write" },
  },
  {
    id: "email",
    title: "Email that reaches inboxes",
    tease: "Lists, opt-in forms, and sends — without leaving the suite.",
    minutes: "7 min",
    icon: Mail,
    steps: [
      "Connect SMTP under Email → Setup before your first real send.",
      "Create a list, then an opt-in form with a public key.",
      "Drop that form key into a page Opt-in block so leads sync automatically.",
      "Compose and send when the list is warm — test to yourself first.",
    ],
    tip: "A short welcome series beats one giant blast. Keep the first email useful, not salesy.",
    cta: { label: "Open Email", to: "/app/email" },
  },
  {
    id: "media",
    title: "Voice, video & thumbnails",
    tease: "Make the click look and sound premium.",
    minutes: "12 min",
    icon: Video,
    steps: [
      "Train a voice once in Voice Training — reuse it across videos.",
      "Build product videos scene by scene in Videos.",
      "Design clickable thumbnails in Thumbnails before you publish.",
      "Pair a strong thumbnail with a headline from Write for A/B tests.",
    ],
    tip: "Thumbnail + headline carry 80% of the click. Finish those before polishing every scene.",
    cta: { label: "Open Videos", to: "/app/videos" },
  },
  {
    id: "bonuses",
    title: "Bonuses that raise perceived value",
    tease: "Create covers and bundles that make the main offer feel richer.",
    minutes: "6 min",
    icon: Sparkles,
    steps: [
      "Create a bonus with a clear name and one concrete outcome.",
      "Generate a cover image from title + concept (or a short prompt).",
      "Attach downloadable resources people actually want.",
      "Bundle related bonuses when the offer needs a “stack.”",
    ],
    tip: "Name the bonus by the result (“Fast-start swipe file”), not the format (“PDF checklist”).",
    cta: { label: "Open Bonuses", to: "/app/bonuses" },
  },
  {
    id: "credits",
    title: "Credits without surprises",
    tease: "AI actions spend credits. Drafts stay editable.",
    minutes: "3 min",
    icon: Lightbulb,
    steps: [
      "Check your balance on the Dashboard or Credits page.",
      "Generation actions (write, covers, voice, video helpers) debit credits.",
      "Failed generations are refunded when the system can detect the failure.",
      "Save and reuse outputs — regenerating the same idea twice costs twice.",
    ],
    tip: "Write a clear prompt once. Iterate in the editable result box instead of burning credits on tiny tweaks.",
    cta: { label: "View credits", to: "/app/credits" },
  },
];

const QUICK = [
  { label: "Pages", to: "/app/pages", icon: FileText },
  { label: "Write", to: "/app/write", icon: PenLine },
  { label: "Email", to: "/app/email", icon: Mail },
  { label: "Voice", to: "/app/voice", icon: Mic2 },
  { label: "Videos", to: "/app/videos", icon: Video },
  { label: "Bonuses", to: "/app/bonuses", icon: Sparkles },
];

export function KnowledgePage() {
  const [activeId, setActiveId] = useState(GUIDES[0]!.id);
  const active = useMemo(
    () => GUIDES.find((g) => g.id === activeId) ?? GUIDES[0]!,
    [activeId],
  );
  const ActiveIcon = active.icon;

  return (
    <div className="grid gap-8" data-testid="knowledge-page">
      <section className="relative overflow-hidden rounded-[28px] border border-line bg-gradient-to-br from-[#eef4ff] via-paper to-[#fff7ed] px-6 py-8 sm:px-8 sm:py-10">
        <div
          className="pointer-events-none absolute -right-16 top-0 h-56 w-56 rounded-full bg-accent/10 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-[#f59e0b]/15 blur-3xl"
          aria-hidden
        />
        <div className="relative grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              <BookOpen className="h-3.5 w-3.5" />
              Knowledge
            </p>
            <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Learn the suite fast.
              <span className="block text-ink-soft">Ship offers with confidence.</span>
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-soft sm:text-base">
              Short guides written in plain English — what to click, what to avoid, and
              how to get your first page live without the overwhelm.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {QUICK.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex items-center gap-2 rounded-2xl border border-line bg-surface/90 px-3 py-2.5 text-sm font-medium text-ink shadow-[var(--shadow-xs)] transition hover:border-accent/30 hover:bg-accent-soft/50"
                >
                  <Icon className="h-4 w-4 text-accent transition group-hover:scale-110" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <PageHeader
        eyebrow="Playbooks"
        title="Pick a guide"
        titleAs="h3"
        description="Every card is a focused path. Open one, follow the steps, move on."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {GUIDES.map((guide) => {
            const Icon = guide.icon;
            const selected = guide.id === active.id;
            return (
              <button
                key={guide.id}
                type="button"
                data-testid={`knowledge-guide-${guide.id}`}
                onClick={() => setActiveId(guide.id)}
                className={cn(
                  "rounded-2xl border px-4 py-3.5 text-left transition",
                  selected
                    ? "border-accent bg-accent-soft shadow-[var(--shadow-xs)]"
                    : "border-line bg-surface hover:border-accent/25 hover:bg-mist/50",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
                      selected
                        ? "border-accent/25 bg-surface text-accent"
                        : "border-line bg-mist text-ink-soft",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{guide.title}</span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                        {guide.minutes}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm text-ink-soft">
                      {guide.tease}
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <article
          className="rounded-[28px] border border-line bg-surface p-5 shadow-[var(--shadow-sm)] sm:p-7"
          data-testid="knowledge-guide-detail"
        >
          <div className="flex items-start gap-3 border-b border-line pb-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-[0_8px_20px_rgba(47,107,255,0.28)]">
              <ActiveIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-xl font-semibold tracking-tight text-ink">
                {active.title}
              </h3>
              <p className="mt-1 text-sm text-ink-soft">{active.tease}</p>
            </div>
          </div>

          <ol className="mt-5 grid gap-3">
            {active.steps.map((step, index) => (
              <li
                key={step}
                className="flex gap-3 rounded-2xl border border-line/80 bg-mist/40 px-3.5 py-3"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                  {index + 1}
                </span>
                <p className="pt-0.5 text-sm leading-relaxed text-ink">{step}</p>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex gap-3 rounded-2xl border border-[#f5d0a9]/80 bg-[#fff7ed] px-4 py-3.5">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#c2410c]" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a3412]">
                Pro tip
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{active.tip}</p>
            </div>
          </div>

          {active.cta ? (
            <div className="mt-6">
              <Link to={active.cta.to}>
                <Button>
                  {active.cta.label}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          ) : null}
        </article>
      </div>

      <section className="rounded-[28px] border border-line bg-ink px-6 py-7 text-white sm:px-8">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
              Remember
            </p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight">
              Clarity beats complexity.
            </h3>
            <ul className="mt-4 grid gap-2 text-sm text-white/80 sm:grid-cols-2">
              {[
                "One clear offer per page",
                "Verify every claim before publishing",
                "Preview on mobile before you share",
                "Reuse winning copy across Write → Email → Ads",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#93c5fd]" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <Link to="/app/pages">
            <Button
              variant="secondary"
              className="border-white/20 bg-white text-ink hover:bg-white/90"
            >
              Start with a page
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
