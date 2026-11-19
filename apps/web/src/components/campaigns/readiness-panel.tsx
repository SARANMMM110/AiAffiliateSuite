import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { CampaignReadiness } from "@/services/campaigns";

const severityLabel = {
  required: "Required",
  recommended: "Recommended",
  optional: "Optional",
} as const;

export function ReadinessPanel({
  readiness,
  loading,
  error,
}: {
  readiness: CampaignReadiness | undefined;
  loading?: boolean;
  error?: string | null;
}) {
  return (
    <div className="grid gap-3" data-testid="readiness-panel">
      <p className="text-sm font-medium text-ink-soft">Launch readiness</p>
      {loading ? <p className="text-sm text-ink-soft">Checking…</p> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {readiness ? (
        <>
          <Alert tone={readiness.ready ? "success" : "info"}>
            {readiness.ready
              ? "Everything required and recommended is in place."
              : readiness.canActivate
                ? "You can activate now, but some recommended items are missing."
                : "Required items are missing before this campaign can be activated."}
          </Alert>
          <ul className="grid gap-2">
            {readiness.checks.map((c) => (
              <li
                key={c.key}
                data-testid="readiness-check"
                className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-2.5 text-sm"
              >
                <span
                  aria-hidden
                  className={cn("mt-0.5 font-bold", c.passed ? "text-ok" : "text-warn")}
                >
                  {c.passed ? "✓" : "!"}
                </span>
                <div>
                  <p className="font-medium">
                    {c.label}{" "}
                    <span className="text-xs font-normal text-ink-soft">
                      ({severityLabel[c.severity]})
                    </span>
                  </p>
                  <p className="text-ink-soft">{c.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
