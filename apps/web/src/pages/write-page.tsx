import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { WriteKind } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LoadingBlock } from "@/components/studio/loading-block";
import { PageHeader } from "@/components/studio/page-header";
import { ApiClientError } from "@/services/api";
import * as writesApi from "@/services/writes";
import { useCredits } from "@/hooks/use-credits";
import { cn } from "@/lib/utils";

const kinds: { id: WriteKind; label: string; hint: string }[] = [
  {
    id: "EMAIL",
    label: "Write Email",
    hint: "Promotional email with subject line.",
  },
  {
    id: "DESCRIPTION",
    label: "Write Description",
    hint: "Product or page description copy.",
  },
  {
    id: "POST",
    label: "Write Post",
    hint: "Short social post draft.",
  },
  {
    id: "HEADLINES",
    label: "Write Headlines",
    hint: "12 conversion hooks plus CTA lines.",
  },
  {
    id: "AD_COPY",
    label: "Write Ad Copy",
    hint: "Paid ad variants for Meta, Google, native.",
  },
  {
    id: "REVIEW",
    label: "Write Review",
    hint: "Long-form product review article.",
  },
];

export function WritePage() {
  const credits = useCredits();
  const qc = useQueryClient();
  const [kind, setKind] = useState<WriteKind>("EMAIL");
  const [topic, setTopic] = useState("");
  const [productName, setProductName] = useState("");
  const [audience, setAudience] = useState("");
  const [features, setFeatures] = useState("");
  const [affiliateLink, setAffiliateLink] = useState("");
  const [adPlatform, setAdPlatform] = useState<
    "generic" | "facebook" | "google" | "native" | "youtube"
  >("generic");
  const [result, setResult] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const history = useQuery({
    queryKey: ["writes"],
    queryFn: writesApi.listWritings,
  });

  const needsProductName = kind === "DESCRIPTION" || kind === "REVIEW";
  const needsFeatures = kind === "DESCRIPTION" || kind === "REVIEW";
  const canGenerate = needsProductName
    ? productName.trim().length >= 1
    : topic.trim().length >= 3;

  const generate = useMutation({
    mutationFn: async () => {
      if (kind === "EMAIL") {
        return writesApi.generateWriting({
          kind: "EMAIL",
          topic,
          audience: audience || undefined,
          affiliateLink: affiliateLink || undefined,
        });
      }
      if (kind === "DESCRIPTION") {
        return writesApi.generateWriting({
          kind: "DESCRIPTION",
          productName,
          features: features || undefined,
          audience: audience || undefined,
          affiliateLink: affiliateLink || undefined,
        });
      }
      if (kind === "POST") {
        return writesApi.generateWriting({
          kind: "POST",
          topic,
          platform: "generic",
          affiliateLink: affiliateLink || undefined,
        });
      }
      if (kind === "HEADLINES") {
        return writesApi.generateWriting({
          kind: "HEADLINES",
          topic,
          audience: audience || undefined,
          affiliateLink: affiliateLink || undefined,
        });
      }
      if (kind === "AD_COPY") {
        return writesApi.generateWriting({
          kind: "AD_COPY",
          topic,
          platform: adPlatform,
          audience: audience || undefined,
          affiliateLink: affiliateLink || undefined,
        });
      }
      return writesApi.generateWriting({
        kind: "REVIEW",
        productName,
        features: features || undefined,
        audience: audience || undefined,
        affiliateLink: affiliateLink || undefined,
      });
    },
    onSuccess: (data) => {
      setResult(data.writing.content);
      void qc.invalidateQueries({ queryKey: ["writes"] });
      void qc.invalidateQueries({ queryKey: ["credits"] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Generation failed"),
  });

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Write"
        title="AI Writing"
        titleAs="h2"
        description="Generate editable AI drafts for emails, ads, reviews, and more."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kinds.map((item) => (
          <button
            key={item.id}
            type="button"
            data-testid={`write-kind-${item.id}`}
            className={cn(
              "rounded-2xl border px-4 py-4 text-left transition",
              kind === item.id
                ? "border-accent bg-accent-soft"
                : "border-line bg-surface hover:bg-mist/60",
            )}
            onClick={() => setKind(item.id)}
          >
            <p className="font-semibold text-ink">{item.label}</p>
            <p className="mt-1 text-sm text-ink-soft">{item.hint}</p>
          </button>
        ))}
      </div>

      <Card className="grid gap-4">
        <p className="text-xs text-ink-muted">
          Credit balance: {credits.data?.balance ?? "…"} · costs are env-configurable
          placeholders
        </p>
        {needsProductName ? (
          <Input
            label="Product name"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
          />
        ) : (
          <Input
            label={
              kind === "EMAIL"
                ? "Email topic"
                : kind === "HEADLINES"
                  ? "Offer / topic"
                  : kind === "AD_COPY"
                    ? "Offer / ad angle"
                    : "Post topic"
            }
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
        )}
        {needsFeatures ? (
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-ink-soft">Known features / notes</span>
            <textarea
              className="min-h-28 rounded-xl border border-line p-3"
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              placeholder="Facts you can verify — leave blank rather than inventing claims"
            />
          </label>
        ) : null}
        {kind === "AD_COPY" ? (
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-ink-soft">Ad channel</span>
            <select
              className="rounded-xl border border-line bg-surface px-3 py-2.5 text-ink outline-none focus:border-accent"
              value={adPlatform}
              onChange={(e) =>
                setAdPlatform(
                  e.target.value as
                    | "generic"
                    | "facebook"
                    | "google"
                    | "native"
                    | "youtube",
                )
              }
            >
              <option value="generic">Generic / multi-channel</option>
              <option value="facebook">Facebook / Instagram</option>
              <option value="google">Google Ads</option>
              <option value="native">Native ads</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>
        ) : null}
        <Input
          label="Audience (optional)"
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
        />
        <Input
          label="Affiliate link (optional)"
          value={affiliateLink}
          onChange={(e) => setAffiliateLink(e.target.value)}
        />
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Button
          loading={generate.isPending}
          disabled={!canGenerate}
          onClick={() => {
            setError(null);
            setCopied(false);
            generate.mutate();
          }}
        >
          Generate draft
        </Button>
      </Card>

      <Card className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-ink">Result</h3>
          <Button
            variant="secondary"
            disabled={!result}
            onClick={async () => {
              await navigator.clipboard.writeText(result);
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <textarea
          className="min-h-56 rounded-2xl border border-line p-3 text-sm"
          value={result}
          onChange={(e) => setResult(e.target.value)}
          placeholder="Generated draft appears here and stays editable."
        />
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line px-6 py-4 font-medium text-ink">
          Recent generations
        </div>
        <div className="divide-y divide-line">
          {history.isLoading ? (
            <div className="px-6 py-4">
              <LoadingBlock label="Loading drafts…" rows={2} />
            </div>
          ) : null}
          {history.data?.items.slice(0, 5).map((item) => (
            <button
              key={item.id}
              type="button"
              className="block w-full px-6 py-4 text-left hover:bg-mist/50"
              onClick={() => setResult(item.content)}
            >
              <p className="font-medium">{item.title}</p>
              <p className="text-sm text-ink-soft">
                {item.kind} · {item.creditCost} credit ·{" "}
                {new Date(item.createdAt).toLocaleString()}
              </p>
            </button>
          ))}
          {history.data?.items.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-ink-soft">No drafts yet.</p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
