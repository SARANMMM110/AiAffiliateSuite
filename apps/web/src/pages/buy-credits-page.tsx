import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_PRICE_USD_CENTS,
  CREDIT_PURCHASE_MIN_CREDITS,
  quoteCreditPurchaseUsdCents,
} from "@aas/shared";
import { Coins, Mail } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/studio/page-header";
import { errMessage } from "@/lib/format";
import {
  createCreditPurchaseEnquiry,
  listMyCreditPurchaseEnquiries,
} from "@/services/credits";

function formatUsd(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function BuyCreditsPage() {
  const qc = useQueryClient();
  const [creditsText, setCreditsText] = useState(String(CREDIT_PACK_CREDITS));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const history = useQuery({
    queryKey: ["credits", "purchase-enquiries"],
    queryFn: () => listMyCreditPurchaseEnquiries({ page: 1, pageSize: 10 }),
  });

  const creditsRequested = useMemo(() => {
    const n = Number(creditsText);
    return Number.isInteger(n) ? n : NaN;
  }, [creditsText]);

  const quotedUsdCents = useMemo(() => {
    if (
      !Number.isInteger(creditsRequested) ||
      creditsRequested < CREDIT_PURCHASE_MIN_CREDITS
    ) {
      return null;
    }
    return quoteCreditPurchaseUsdCents(creditsRequested);
  }, [creditsRequested]);

  const submit = useMutation({
    mutationFn: () =>
      createCreditPurchaseEnquiry({
        creditsRequested,
        note: note.trim() || undefined,
      }),
    onSuccess: async (data) => {
      setError(null);
      setSuccess(
        `Enquiry sent for ${data.enquiry.creditsRequested.toLocaleString()} credits (${formatUsd(data.enquiry.quotedUsdCents)}). We'll email you about payment.`,
      );
      setNote("");
      await qc.invalidateQueries({ queryKey: ["credits", "purchase-enquiries"] });
    },
    onError: (e) => {
      setSuccess(null);
      setError(errMessage(e, "Could not submit enquiry"));
    },
  });

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSuccess(null);
    setError(null);
    if (
      !Number.isInteger(creditsRequested) ||
      creditsRequested < CREDIT_PURCHASE_MIN_CREDITS
    ) {
      setError(`Enter at least ${CREDIT_PURCHASE_MIN_CREDITS} credit.`);
      return;
    }
    submit.mutate();
  }

  return (
    <div className="grid gap-6" data-testid="buy-credits-page">
      <PageHeader
        eyebrow="Top up"
        title="Buy credits"
        description={`${CREDIT_PACK_CREDITS} credits = ${formatUsd(CREDIT_PACK_PRICE_USD_CENTS)}. Payment is arranged by email after you submit.`}
        actions={
          <Link
            to="/app/credits"
            className="text-sm font-medium text-accent hover:underline"
          >
            ← Credit ledger
          </Link>
        }
      />

      <Card className="max-w-xl p-6">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent">
            <Coins className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-ink">Request more credits</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Choose how many credits you need. The price updates automatically.
            </p>
          </div>
        </div>

        {error ? <Alert tone="error" className="mb-4">{error}</Alert> : null}
        {success ? <Alert tone="success" className="mb-4">{success}</Alert> : null}

        <form className="grid gap-4" onSubmit={onSubmit}>
          <Input
            label="How many credits?"
            name="credits"
            inputMode="numeric"
            value={creditsText}
            onChange={(e) => setCreditsText(e.target.value)}
            placeholder={String(CREDIT_PACK_CREDITS)}
            data-testid="buy-credits-amount"
          />
          <p className="text-xs text-ink-muted">
            Any amount · priced at {formatUsd(CREDIT_PACK_PRICE_USD_CENTS)} per{" "}
            {CREDIT_PACK_CREDITS} credits (e.g. 150 → {formatUsd(quoteCreditPurchaseUsdCents(150))})
          </p>

          <div className="rounded-2xl border border-line bg-mist/60 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Estimated total
            </p>
            <p
              className="mt-1 text-3xl font-extrabold tabular-nums text-ink"
              data-testid="buy-credits-price"
            >
              {quotedUsdCents == null ? "—" : formatUsd(quotedUsdCents)}
            </p>
            {quotedUsdCents != null ? (
              <p className="mt-1 text-sm text-ink-soft">
                {creditsRequested.toLocaleString()} credits ×{" "}
                {formatUsd(CREDIT_PACK_PRICE_USD_CENTS)} / {CREDIT_PACK_CREDITS}
              </p>
            ) : creditsText.trim() !== "" && Number.isInteger(creditsRequested) ? (
              <p className="mt-1 text-sm text-rose-600" data-testid="buy-credits-invalid">
                Enter at least {CREDIT_PURCHASE_MIN_CREDITS} credit.
              </p>
            ) : creditsText.trim() !== "" ? (
              <p className="mt-1 text-sm text-rose-600">Enter a whole number of credits.</p>
            ) : null}
          </div>

          <Input
            label="Note for admin (optional)"
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Preferred contact time, company name…"
            data-testid="buy-credits-note"
          />

          <Button
            type="submit"
            loading={submit.isPending}
            data-testid="buy-credits-submit"
          >
            Submit enquiry
          </Button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-soft">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p>
            After you submit, our team receives your request in the admin panel
            and will contact you by email to arrange payment. Credits are added
            once payment is confirmed.
          </p>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-line px-5 py-4 font-medium text-ink">
          Your recent enquiries
        </div>
        <div className="divide-y divide-line">
          {history.isLoading ? (
            <p className="px-5 py-4 text-sm text-ink-soft">Loading…</p>
          ) : null}
          {!history.isLoading && (history.data?.items.length ?? 0) === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-soft">No enquiries yet.</p>
          ) : null}
          {history.data?.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm"
            >
              <div>
                <p className="font-medium text-ink">
                  {item.creditsRequested.toLocaleString()} credits ·{" "}
                  {formatUsd(item.quotedUsdCents)}
                </p>
                <p className="text-ink-soft">
                  {new Date(item.createdAt).toLocaleString()}
                  {item.note ? ` · ${item.note}` : ""}
                </p>
              </div>
              <Badge>{item.status}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
