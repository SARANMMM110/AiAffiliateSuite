import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { useBrand } from "@/app/brand-context";
import {
  WlLogo,
  WlSafeLink,
  WlText,
} from "@/components/whitelabel/wl-editable";
import { PLATFORM_LOGO_URL } from "@/lib/brand-assets";

type AuthLayoutProps = {
  /** Whitelabel studio: render children instead of route Outlet. */
  preview?: boolean;
  children?: ReactNode;
};

const STUDIO_CHIPS = [
  "Pages",
  "Voice",
  "Video",
  "Thumbnails",
  "Email",
  "Write",
  "Bonuses",
] as const;

export function AuthLayout({ preview = false, children }: AuthLayoutProps) {
  const brand = useBrand();
  const headline =
    brand.loginHeadline || "Build campaigns with a calm, premium workspace.";
  const body =
    brand.loginBody ||
    "Pages, voice, video, email, and offers — organized like a modern product dashboard.";

  return (
    <div
      className={
        preview
          ? "relative flex min-h-[640px] items-center justify-center overflow-hidden bg-paper px-4 py-8 sm:px-6"
          : "relative flex min-h-dvh items-center justify-center overflow-hidden bg-paper px-4 py-8 sm:px-6"
      }
      data-testid={preview ? "auth-layout-preview" : "auth-layout"}
    >
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
      >
        <div className="absolute -left-[12%] top-[-18%] h-[42rem] w-[42rem] rounded-full bg-[radial-gradient(circle,rgba(47,107,255,0.18),transparent_68%)] auth-orb" />
        <div className="absolute -right-[8%] bottom-[-22%] h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.12),transparent_70%)] auth-orb [animation-delay:-6s]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,252,249,0.55),transparent_42%,rgba(246,243,238,0.9))]" />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(28,25,23,0.05) 0.8px, transparent 0.8px)",
            backgroundSize: "18px 18px",
          }}
        />
      </div>

      <div className="auth-rise relative z-10 grid w-full max-w-[1040px] overflow-hidden rounded-[32px] border border-white/70 bg-surface shadow-[var(--shadow-shell)] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden min-h-[560px] flex-col justify-between overflow-hidden bg-sidebar p-10 text-white lg:flex xl:p-12">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden
          >
            <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(255,255,255,0.16)_0%,transparent_42%,rgba(15,40,120,0.28)_100%)]" />
            <div className="absolute -right-16 top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl auth-orb" />
            <div className="absolute -left-10 bottom-10 h-44 w-44 rounded-full bg-[#60a5fa]/25 blur-2xl auth-orb [animation-delay:-4s]" />
            <div className="absolute inset-x-0 top-0 h-px overflow-hidden">
              <div className="auth-sheen h-full w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            </div>
          </div>

          <div className="relative">
            <WlLogo
              src={brand.logoUrl || PLATFORM_LOGO_URL}
              alt="AI Affiliate Suite"
              className="h-12 w-auto max-w-[14rem] object-contain"
              fallback={null}
            />
            <WlText
              field="loginHeadline"
              as="h1"
              className="mt-9 max-w-md font-display text-[2.35rem] font-extrabold leading-[1.12] tracking-tight text-balance xl:text-5xl"
              placeholder="Login headline"
            >
              {headline}
            </WlText>
            <WlText
              field="loginBody"
              as="p"
              multiline
              className="mt-5 max-w-sm text-[0.95rem] leading-7 text-white/80"
              placeholder="Login supporting text"
            >
              {body}
            </WlText>
          </div>

          <div className="relative grid gap-5">
            <div className="flex flex-wrap gap-2">
              {STUDIO_CHIPS.map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm"
                >
                  {chip}
                </span>
              ))}
            </div>
            <p className="text-xs leading-5 text-white/65">
              One workspace for create and promote — credits, seats, and studios
              stay aligned to your plan.
            </p>
          </div>
        </section>

        <section className="relative flex flex-col justify-center bg-[linear-gradient(180deg,#fffcf9_0%,#ffffff_48%)] px-6 py-10 sm:px-10 lg:px-12 lg:py-12">
          <div className="auth-rise auth-rise-delay-1 mx-auto w-full max-w-[22.5rem]">
            <WlSafeLink
              to="/"
              className="mb-8 inline-flex items-center transition hover:opacity-80 lg:hidden"
              aria-label="AI Affiliate Suite"
            >
              <WlLogo
                src={brand.logoUrl || PLATFORM_LOGO_URL}
                alt="AI Affiliate Suite"
                className="h-10 w-auto max-w-[12rem] object-contain"
                fallback={null}
              />
            </WlSafeLink>
            {preview ? children : <Outlet />}
          </div>
        </section>
      </div>
    </div>
  );
}
