import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Clock3,
  Target,
  TrendingUp,
} from "lucide-react";
import { StakePanel } from "@/components/markets/stake-panel";
import { getConfiguredBuilderCode, getPredictionMarketDetail } from "@/lib/markets";
import {
  formatDateTime,
  formatPercent,
  formatTokenAmount,
  formatUsd,
} from "@/lib/market-utils";

export const dynamic = "force-dynamic";

type MarketDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function MarketDetailPage({
  params,
}: MarketDetailPageProps) {
  const { id } = await params;
  const market = await getPredictionMarketDetail(id);

  if (!market) {
    notFound();
  }

  const builderCode = getConfiguredBuilderCode();
  const network =
    (process.env.PACIFICA_API_URL ?? "").includes("test-api") ||
    !(process.env.PACIFICA_API_URL ?? "")
      ? "testnet"
      : "mainnet";

  return (
    <main className="space-y-8 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
          href="/markets"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to markets
        </Link>

        <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/75 px-4 py-2 text-xs uppercase tracking-[0.22em] text-muted-foreground">
          <Clock3 className="h-3.5 w-3.5" />
          {market.countdown}
        </div>
      </div>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-[2.25rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)] backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
                {market.market.asset} prediction market
              </p>
              <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
                {market.market.title}
              </h1>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground">
                {market.market.description || "No extra thesis attached yet."}
              </p>
            </div>

            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground">
              <Bot className="h-4 w-4" />
              AI confidence 0
            </span>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
              <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                Target
              </p>
              <p className="mt-2 text-2xl font-semibold">
                {market.market.direction === "above" ? "Above" : "Below"}{" "}
                {formatUsd(market.market.target_price, 2)}
              </p>
            </article>

            <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
              <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                Pacifica mark
              </p>
              <p className="mt-2 text-2xl font-semibold">
                {market.currentPrice
                  ? formatUsd(market.currentPrice.mark_price, 2)
                  : "Unavailable"}
              </p>
            </article>

            <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
              <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                Deadline
              </p>
              <p className="mt-2 text-lg font-semibold">
                {formatDateTime(market.market.deadline)}
              </p>
            </article>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className="rounded-[1.75rem] border border-border/70 bg-background/75 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">Crowd vs agent split</h2>
                  <p className="text-sm text-muted-foreground">
                    Placeholder agent data until the scoring service lands.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span>Crowd YES</span>
                    <span>{formatPercent(market.yesPercentage)}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${market.yesPercentage}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span>Agents YES</span>
                    <span>{formatPercent(market.agentYesPercentage)}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${market.agentYesPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-[1.75rem] border border-border/70 bg-background/75 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/30 text-accent-foreground">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">Resolution state</h2>
                  <p className="text-sm text-muted-foreground">
                    Uses Pacifica mark price only.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3 text-sm text-muted-foreground">
                <p>Status: <span className="font-medium text-foreground">{market.market.status}</span></p>
                <p>Total pool: <span className="font-medium text-foreground">{formatTokenAmount(market.totalPool, 2)}</span></p>
                <p>Stake minimum: <span className="font-medium text-foreground">{formatTokenAmount(market.stakeMinimum, 2)}</span></p>
                <p>Creation fee: <span className="font-medium text-foreground">{formatTokenAmount(market.creationFee, 2)}</span></p>
                {market.market.status === "resolved" && market.winningSide ? (
                  <p>
                    Outcome:{" "}
                    <span className="font-medium text-foreground">
                      {market.winningSide.toUpperCase()} won at{" "}
                      {formatUsd(market.market.resolution_price, 2)}
                    </span>
                  </p>
                ) : (
                  <p>Outcome will lock when settlement runs after the deadline.</p>
                )}
              </div>
            </section>
          </div>
        </div>

        <StakePanel
          builderCode={builderCode}
          deadline={market.market.deadline}
          marketId={market.market.id}
          marketStatus={market.market.status}
          network={network}
          stakeMinimum={market.stakeMinimum}
        />
      </section>

      <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
              Position history
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Every stake placed on this market.
            </h2>
          </div>
        </div>

        {market.positions.length > 0 ? (
          <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-border/70">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-background/80 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-4 font-medium">Trader</th>
                  <th className="px-4 py-4 font-medium">Side</th>
                  <th className="px-4 py-4 font-medium">Stake</th>
                  <th className="px-4 py-4 font-medium">Payout</th>
                  <th className="px-4 py-4 font-medium">Placed</th>
                </tr>
              </thead>
              <tbody>
                {market.positions.map((entry) => (
                  <tr
                    key={entry.position.id}
                    className="border-t border-border/70 bg-card/40"
                  >
                    <td className="px-4 py-4">
                      <div className="space-y-1">
                        <p className="font-medium">
                          {entry.user?.username ?? "Arena trader"}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {entry.user?.wallet_address ?? entry.position.user_id}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-4 uppercase">{entry.position.side}</td>
                    <td className="px-4 py-4">
                      {formatTokenAmount(entry.position.stake_amount, 2)}
                    </td>
                    <td className="px-4 py-4">
                      {market.market.status === "resolved"
                        ? formatTokenAmount(entry.displayPayoutAmount, 2)
                        : "--"}
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">
                      {formatDateTime(entry.position.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 rounded-[1.5rem] border border-dashed border-border/70 bg-background/55 p-8 text-center text-sm text-muted-foreground">
            No positions yet. The first stake defines the tape.
          </div>
        )}
      </section>
    </main>
  );
}
