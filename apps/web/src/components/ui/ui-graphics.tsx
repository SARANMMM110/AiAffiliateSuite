import { cn } from "@/lib/utils";

/** Soft concentric rings — used in empty states and feature marks */
export function RingBurst({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={cn("h-full w-full", className)} aria-hidden>
      <circle cx="48" cy="48" r="44" fill="none" stroke="currentColor" strokeWidth="1.25" opacity="0.22" />
      <circle cx="48" cy="48" r="32" fill="none" stroke="currentColor" strokeWidth="1.25" opacity="0.35" />
      <circle cx="48" cy="48" r="20" fill="currentColor" opacity="0.12" />
      <circle cx="48" cy="48" r="10" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

/** Abstract sparkle / create mark */
export function SparkMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-full w-full", className)} aria-hidden>
      <rect x="8" y="8" width="48" height="48" rx="16" fill="currentColor" opacity="0.12" />
      <path
        d="M32 16l2.4 10.2L44 28.6l-9.6 2.4L32 41l-2.4-9.9L20 28.6l9.6-2.4L32 16z"
        fill="currentColor"
      />
      <circle cx="46" cy="18" r="2.5" fill="currentColor" opacity="0.7" />
      <circle cx="18" cy="44" r="2" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

/** Soft area chart fill for metric panels */
export function WaveGraphic({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 72" preserveAspectRatio="none" className={cn("h-full w-full", className)} aria-hidden>
      <defs>
        <linearGradient id="waveFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path
        d="M0 46 C28 46 28 18 56 22 C84 26 84 8 112 14 C140 20 140 34 168 28 C196 22 196 40 224 34 L240 30 L240 72 L0 72 Z"
        fill="url(#waveFill)"
      />
      <path
        d="M0 46 C28 46 28 18 56 22 C84 26 84 8 112 14 C140 20 140 34 168 28 C196 22 196 40 224 34 L240 30"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Dot grid backdrop */
export function DotGrid({ className }: { className?: string }) {
  return (
    <svg className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} aria-hidden>
      <defs>
        <pattern id="uiDotGrid" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.1" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#uiDotGrid)" opacity="0.45" />
    </svg>
  );
}

/** Stacked coins for credits panels */
export function CoinStack({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={cn("h-full w-full", className)} aria-hidden>
      <ellipse cx="62" cy="86" rx="34" ry="12" fill="currentColor" opacity="0.12" />
      <ellipse cx="62" cy="78" rx="34" ry="14" fill="currentColor" opacity="0.22" />
      <ellipse cx="62" cy="78" rx="34" ry="14" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.45" />
      <ellipse cx="54" cy="58" rx="30" ry="13" fill="currentColor" opacity="0.28" />
      <ellipse cx="54" cy="58" rx="30" ry="13" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.55" />
      <ellipse cx="66" cy="38" rx="28" ry="12" fill="currentColor" opacity="0.38" />
      <ellipse cx="66" cy="38" rx="28" ry="12" fill="none" stroke="currentColor" strokeWidth="2.25" opacity="0.75" />
      <circle cx="66" cy="38" r="8" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.9" />
      <path d="M66 32v12M62 38h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

/** Decorative hero blobs / orbit scene */
export function HeroOrbit({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 200" className={cn("h-full w-full", className)} aria-hidden>
      <defs>
        <linearGradient id="heroOrbA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#dbe7ff" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="heroOrbB" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#2f6bff" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <circle cx="150" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.25" />
      <circle cx="150" cy="100" r="54" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
      <circle cx="150" cy="100" r="28" fill="url(#heroOrbA)" />
      <circle cx="92" cy="58" r="18" fill="url(#heroOrbB)" />
      <circle cx="214" cy="72" r="12" fill="#ffffff" opacity="0.7" />
      <circle cx="198" cy="148" r="16" fill="url(#heroOrbB)" opacity="0.75" />
      <circle cx="108" cy="148" r="9" fill="#ffffff" opacity="0.55" />
      <path
        d="M70 110c22-34 58-48 96-40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

/** Soft abstract window / media frame */
export function MediaFrame({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={cn("h-full w-full", className)} aria-hidden>
      <rect x="8" y="10" width="144" height="90" rx="18" fill="currentColor" opacity="0.1" />
      <rect x="8" y="10" width="144" height="90" rx="18" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.35" />
      <circle cx="28" cy="28" r="4" fill="currentColor" opacity="0.45" />
      <circle cx="42" cy="28" r="4" fill="currentColor" opacity="0.3" />
      <circle cx="56" cy="28" r="4" fill="currentColor" opacity="0.2" />
      <rect x="24" y="44" width="72" height="8" rx="4" fill="currentColor" opacity="0.35" />
      <rect x="24" y="60" width="112" height="6" rx="3" fill="currentColor" opacity="0.2" />
      <rect x="24" y="72" width="96" height="6" rx="3" fill="currentColor" opacity="0.15" />
      <path d="M108 48l28 34H80l12-16 8 10 8-28z" fill="currentColor" opacity="0.28" />
    </svg>
  );
}
