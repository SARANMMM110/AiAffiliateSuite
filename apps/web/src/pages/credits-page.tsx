import { ArrowDownLeft, ArrowUpRight, Coins, History } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useCredits } from "@/hooks/use-credits";
import { fetchCreditTransactions } from "@/services/credits";
import { LoadingBlock } from "@/components/studio/loading-block";
import { PageHeader } from "@/components/studio/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CoinStack, DotGrid, WaveGraphic } from "@/components/ui/ui-graphics";

export function CreditsPage() {
  const balance = useCredits();
  const tx = useQuery({
    queryKey: ["credits", "transactions"],
    queryFn: fetchCreditTransactions,
  });

  const items = tx.data?.items ?? [];
  const creditsIn = items.filter((i) => i.amount > 0).reduce((s, i) => s + i.amount, 0);
  const creditsOut = items.filter((i) => i.amount < 0).reduce((s, i) => s + Math.abs(i.amount), 0);

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Ledger"
        title="Credits"
        description="One-time balance and ledger history. Need more? Buy credits and we'll arrange payment by email."
        actions={
          <Link
            to="/app/credits/buy"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(47,107,255,0.28)] hover:bg-accent-strong"
          >
            Buy credits
          </Link>
        }
      />

      <Card className="relative overflow-hidden border-accent/25 bg-gradient-to-br from-accent via-accent to-accent-strong p-6 text-white shadow-[0_16px_40px_rgba(47,107,255,0.28)] md:p-7">
        <div className="pointer-events-none absolute inset-0 text-white/20" aria-hidden>
          <DotGrid />
        </div>
        <div className="pointer-events-none absolute -right-4 -top-2 h-40 w-40 text-white/55 md:h-48 md:w-48" aria-hidden>
          <CoinStack />
        </div>
        <div className="relative grid gap-6 md:grid-cols-[1.2fr_0.8fr] md:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold">
              <Coins className="h-3.5 w-3.5" />
              Available balance
            </div>
            <p className="text-5xl font-extrabold tracking-tight tabular-nums md:text-6xl">
              {balance.isLoading ? "…" : (balance.data?.balance ?? 0)}
            </p>
            <p className="mt-2 text-sm text-white/75">Ready to spend across studios</p>
          </div>
          <div className="h-20 text-white md:h-24">
            <WaveGraphic />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="relative overflow-hidden">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-ink-muted">Credits in</p>
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-ok/20 bg-ok-soft text-ok">
              <ArrowDownLeft className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums text-ink">
            {tx.isLoading ? "…" : creditsIn}
          </p>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-ink-muted">Credits out</p>
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-accent/20 bg-accent-soft text-accent">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums text-ink">
            {tx.isLoading ? "…" : creditsOut}
          </p>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-ink-muted">Entries</p>
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-line bg-mist text-ink-soft">
              <History className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums text-ink">
            {tx.isLoading ? "…" : items.length}
          </p>
        </Card>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-gradient-to-r from-mist/70 to-surface px-5 py-4 md:px-6">
          <div>
            <p className="font-bold text-ink">Recent transactions</p>
            <p className="text-sm text-ink-muted">Ledger activity</p>
          </div>
          <Badge tone="muted">{tx.isLoading ? "…" : `${items.length} shown`}</Badge>
        </div>
        <div className="divide-y divide-line">
          {tx.isLoading ? (
            <div className="px-5 py-4 md:px-6">
              <LoadingBlock label="Loading transactions…" rows={2} />
            </div>
          ) : null}
          {!tx.isLoading && items.length === 0 ? (
            <div className="px-5 py-12 text-center md:px-6">
              <div className="mx-auto mb-3 h-16 w-16 text-accent">
                <CoinStack />
              </div>
              <p className="font-semibold text-ink">No transactions yet</p>
              <p className="mt-1 text-sm text-ink-muted">Usage will appear here.</p>
            </div>
          ) : null}
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 px-5 py-4 text-sm transition hover:bg-mist/40 md:px-6"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={
                    item.amount > 0
                      ? "grid h-10 w-10 place-items-center rounded-2xl border border-ok/20 bg-ok-soft text-ok"
                      : "grid h-10 w-10 place-items-center rounded-2xl border border-line bg-mist text-ink-soft"
                  }
                >
                  {item.amount > 0 ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{item.description}</p>
                  <p className="mt-0.5 truncate text-ink-muted">
                    {item.type} · {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <p
                className={
                  item.amount > 0
                    ? "shrink-0 font-bold tabular-nums text-ok"
                    : "shrink-0 font-bold tabular-nums text-ink"
                }
              >
                {item.amount > 0 ? `+${item.amount}` : item.amount}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
