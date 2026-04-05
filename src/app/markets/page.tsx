import Link from "next/link";
import { ArrowRight, Clock3, Filter } from "lucide-react";
import { CreateMarketModal } from "@/components/markets/create-market-modal";
import { MarketCard } from "@/components/markets/market-card";
import { listAvailableMarketAssets, listPredictionMarkets } from "@/lib/markets";
import { normalizeStatusFilter } from "@/lib/market-utils";

export const dynamic = "force-dynamic";

const FILTER_OPTIONS = [
  { label: "Open", value: "open" },
  { label: "Closing Soon", value: "closing-soon" },
  { label: "Resolved", value: "resolved" },
] as const;

type MarketsPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default async function MarketsPage({
  searchParams,
}: MarketsPageProps) {
  const resolvedSearchParams = await searchParams;
  const activeFilter = normalizeStatusFilter(resolvedSearchParams.status);
  const [markets, assets] = await Promise.all([
    listPredictionMarkets(),
    listAvailableMarketAssets(),
  ]);

  const counts = markets.reduce(
    (accumulator, market) => {
      accumulator[market.statusFilter] += 1;
      return accumulator;
    },
    {
      "closing-soon": 0,
      open: 0,
      resolved: 0,
    },
  );
  const filteredMarkets = markets.filter(
    (market) => market.statusFilter === activeFilter,
  );

  return (
    <main className="space-y-8 pb-16">
      <section className="flex flex-col gap-6 rounded-[2.25rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)] backdrop-blur lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-4">
          <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
            Prediction Markets
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Browse the active floor, create fresh targets, and watch the crowd
            split in real time.
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground">
            Every market settles against Pacifica mark price only. Open markets,
            urgent closes, and resolved outcomes all live in one surface.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <CreateMarketModal assets={assets} />
          <Link
            className="inline-flex items-center justify-center gap-2 rounded-full border border-border/70 bg-background/80 px-5 py-3 text-sm font-medium hover:bg-accent/25"
            href="/api/settlement"
          >
            Run settlement
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="flex flex-wrap items-center gap-3">
          {FILTER_OPTIONS.map((option) => {
            const isActive = option.value === activeFilter;
            const count = counts[option.value];

            return (
              <Link
                key={option.value}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${
                  isActive
                    ? "border-primary/45 bg-primary/12 text-foreground"
                    : "border-border/70 bg-card/70 text-muted-foreground hover:bg-secondary"
                }`}
                href={`/markets?status=${option.value}`}
              >
                {option.label}
                <span className="rounded-full bg-background/75 px-2 py-0.5 text-xs">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-4 py-2 text-sm text-muted-foreground">
          <Filter className="h-4 w-4" />
          {filteredMarkets.length} markets in view
        </div>
      </section>

      {filteredMarkets.length > 0 ? (
        <section className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
          {filteredMarkets.map((market) => (
            <MarketCard key={market.market.id} market={market} />
          ))}
        </section>
      ) : (
        <section className="rounded-[2rem] border border-dashed border-border/70 bg-card/65 p-10 text-center">
          <Clock3 className="mx-auto h-6 w-6 text-muted-foreground" />
          <h2 className="mt-4 text-2xl font-semibold">
            No markets in this lane yet.
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Switch the filter or launch a new market to seed the board.
          </p>
        </section>
      )}
    </main>
  );
}
