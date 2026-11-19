import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import type { WhitelabelMenuLabels, WhitelabelPublicBrand } from "@aas/shared";
import {
  PLATFORM_FAVICON_URL,
  PLATFORM_LOGO_URL,
} from "@/lib/brand-assets";
import { resolveApiUrl } from "@/services/api";
import { fetchPublicBrand } from "@/services/whitelabel";

export type AppBrand = {
  brandName: string;
  brandSubtitle: string;
  tagline: string | null;
  logoUrl: string | null;
  iconUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  loginHeadline: string | null;
  loginBody: string | null;
  salesHeadline: string | null;
  salesBody: string | null;
  menuLabels: WhitelabelMenuLabels;
  supportEmail: string | null;
  hostname: string | null;
  isCustomDomain: boolean;
};

export const DEFAULT_BRAND: AppBrand = {
  brandName: "AI Affiliate",
  brandSubtitle: "Suite",
  tagline: null,
  logoUrl: PLATFORM_LOGO_URL,
  iconUrl: PLATFORM_FAVICON_URL,
  primaryColor: null,
  secondaryColor: null,
  loginHeadline: null,
  loginBody: null,
  salesHeadline: null,
  salesBody: null,
  menuLabels: {},
  supportEmail: null,
  hostname: null,
  isCustomDomain: false,
};

const BrandContext = createContext<AppBrand>(DEFAULT_BRAND);

function splitBrandName(name: string): { title: string; subtitle: string } {
  const trimmed = name.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return {
      title: parts.slice(0, -1).join(" "),
      subtitle: parts[parts.length - 1]!,
    };
  }
  return { title: trimmed || "AI Affiliate", subtitle: "Suite" };
}

export function softAccent(hex: string): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return "#e8efff";
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const mix = (channel: number) => Math.round(channel * 0.18 + 255 * 0.82);
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(mix(r))}${toHex(mix(g))}${toHex(mix(b))}`;
}

export function darkenAccent(hex: string): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return "#1d4ed8";
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const shade = (channel: number) => Math.max(0, Math.round(channel * 0.78));
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(shade(r))}${toHex(shade(g))}${toHex(shade(b))}`;
}

export function mapPublicBrand(brand: WhitelabelPublicBrand): AppBrand {
  const { title, subtitle } = splitBrandName(brand.brandName);
  return {
    brandName: title,
    brandSubtitle: subtitle,
    tagline: brand.tagline,
    logoUrl: brand.logoUrl
      ? resolveApiUrl(brand.logoUrl)
      : PLATFORM_LOGO_URL,
    iconUrl: brand.iconUrl
      ? resolveApiUrl(brand.iconUrl)
      : PLATFORM_FAVICON_URL,
    primaryColor: brand.primaryColor,
    secondaryColor: brand.secondaryColor,
    loginHeadline: brand.loginHeadline,
    loginBody: brand.loginBody,
    salesHeadline: brand.salesHeadline,
    salesBody: brand.salesBody,
    menuLabels: brand.menuLabels ?? {},
    supportEmail: brand.supportEmail,
    hostname: brand.hostname,
    isCustomDomain: true,
  };
}

/** Draft form → AppBrand for the Canva-style preview (does not publish). */
export function appBrandFromDraft(input: {
  brandName: string;
  tagline: string;
  logoUrl: string;
  iconUrl: string;
  primaryColor: string;
  secondaryColor: string;
  loginHeadline: string;
  loginBody: string;
  salesHeadline: string;
  salesBody: string;
  menuLabels: WhitelabelMenuLabels;
  supportEmail: string;
  hostname: string;
}): AppBrand {
  const full = input.brandName.trim() || "Your Brand";
  const { title, subtitle } = splitBrandName(full);
  return {
    brandName: title,
    brandSubtitle: subtitle,
    tagline: input.tagline.trim() || null,
    logoUrl: input.logoUrl.trim()
      ? resolveApiUrl(input.logoUrl.trim()) || input.logoUrl.trim()
      : PLATFORM_LOGO_URL,
    iconUrl: input.iconUrl.trim()
      ? resolveApiUrl(input.iconUrl.trim()) || input.iconUrl.trim()
      : PLATFORM_FAVICON_URL,
    primaryColor: input.primaryColor || null,
    secondaryColor: input.secondaryColor || null,
    loginHeadline: input.loginHeadline.trim() || null,
    loginBody: input.loginBody.trim() || null,
    salesHeadline: input.salesHeadline.trim() || null,
    salesBody: input.salesBody.trim() || null,
    menuLabels: input.menuLabels ?? {},
    supportEmail: input.supportEmail.trim() || null,
    hostname: input.hostname,
    isCustomDomain: true,
  };
}

/**
 * Platform / loopback hosts never paint tenant branding.
 * Custom-domain hosts resolve ACTIVE brand via the API.
 */
export function isPlatformHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return true;
  }
  const configured = String(
    import.meta.env.VITE_PLATFORM_HOSTNAME || "",
  )
    .trim()
    .toLowerCase();
  if (configured && (host === configured || host === `www.${configured}`)) {
    return true;
  }
  return false;
}

function applyRootBrandVars(brand: AppBrand) {
  const root = document.documentElement;
  if (brand.isCustomDomain && brand.primaryColor) {
    root.style.setProperty("--color-accent", brand.primaryColor);
    root.style.setProperty(
      "--color-accent-strong",
      darkenAccent(brand.primaryColor),
    );
    root.style.setProperty(
      "--color-accent-soft",
      softAccent(brand.primaryColor),
    );
    root.style.setProperty("--color-sidebar", brand.primaryColor);
  } else {
    root.style.removeProperty("--color-accent");
    root.style.removeProperty("--color-accent-strong");
    root.style.removeProperty("--color-accent-soft");
    root.style.removeProperty("--color-sidebar");
  }

  if (brand.isCustomDomain && brand.secondaryColor) {
    root.style.setProperty("--color-accent-warm", brand.secondaryColor);
  } else {
    root.style.removeProperty("--color-accent-warm");
  }

  const fullName = `${brand.brandName} ${brand.brandSubtitle}`.trim();
  document.title = fullName || "AI Affiliate Suite";

  const favicon =
    document.querySelector<HTMLLinkElement>("link[rel='icon']") ??
    (() => {
      const link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
      return link;
    })();
  favicon.type = "image/png";
  favicon.href = brand.iconUrl || PLATFORM_FAVICON_URL;
}

export function BrandProvider({ children }: { children: ReactNode }) {
  const hostname =
    typeof window !== "undefined" ? window.location.hostname : "localhost";
  const onPlatform = isPlatformHostname(hostname);

  const query = useQuery({
    queryKey: ["public-brand", hostname],
    queryFn: () => fetchPublicBrand(hostname),
    staleTime: 60_000,
    enabled: !onPlatform,
  });

  const brand = useMemo(() => {
    // Main platform / loopback: always house brand — never tenant paint.
    if (onPlatform) return DEFAULT_BRAND;
    if (query.data?.brand) return mapPublicBrand(query.data.brand);
    return DEFAULT_BRAND;
  }, [onPlatform, query.data?.brand]);

  useEffect(() => {
    applyRootBrandVars(brand);
  }, [brand]);

  return (
    <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>
  );
}

/**
 * Local preview brand for the Whitelabel studio.
 * Scopes CSS vars to the wrapper so the main site chrome is untouched.
 */
export function BrandPreviewProvider({
  brand,
  children,
  className,
}: {
  brand: AppBrand;
  children: ReactNode;
  className?: string;
}) {
  const style = useMemo(() => {
    const next: CSSProperties & Record<string, string> = {};
    if (brand.primaryColor) {
      next["--color-accent"] = brand.primaryColor;
      next["--color-accent-strong"] = darkenAccent(brand.primaryColor);
      next["--color-accent-soft"] = softAccent(brand.primaryColor);
      next["--color-sidebar"] = brand.primaryColor;
    }
    if (brand.secondaryColor) {
      next["--color-accent-warm"] = brand.secondaryColor;
    }
    return next;
  }, [brand.primaryColor, brand.secondaryColor]);

  return (
    <BrandContext.Provider value={brand}>
      <div className={className} style={style} data-wl-brand-preview="">
        {children}
      </div>
    </BrandContext.Provider>
  );
}

export function useBrand() {
  return useContext(BrandContext);
}
