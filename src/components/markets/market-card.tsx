import Link from "next/link";
import { ArrowUpRight, Bot, Clock3 } from "lucide-react";
import type { MarketListEntry } from "@/lib/markets";
import {
  formatPercent,
  formatTokenAmount,
  formatUsd,
} from "@/lib/market-utils";

type MarketCardProps = {
  market: MarketListEntry;
};

export function MarketCard({ market }: MarketCardProps) {
  return (
    <Link
      href={`/markets/${market.market.id}`}
      className="group rounded-[2rem] border border-border/70 bg-card/88 p-6 shadow-[0_20px_80px_-48px_rgba(15,23,42,0.45)] backdrop-blur transition-transform hover:-translate-y-0.5 hover:border-primary/35"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.22em] text-muted-foreground">
            <span>{market.market.asset}</span>
            <span className="h-1 w-1 rounded-full bg-border" />
            <span>{market.statusFilter.replace("-", " ")}</span>
          </div>

          <div>
            <h2 className="max-w-xs text-2xl font-semibold tracking-tight text-foreground">
              {market.market.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {market.market.direction === "above" ? "Above" : "Below"}{" "}
              {formatUsd(market.market.target_price, 2)} by{" "}
              {new Date(market.market.deadline).toLocaleDateString("en-US", {
                day: "numeric",
                month: "short",
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
            <Bot className="h-3.5 w-3.5" />
            AI 0
          </span>
          <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>

      <div className="mt-8 space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock3 className="h-4 w-4" />
          {market.countdown}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <span>YES {formatPercent(market.yesPercentage)}</span>
            <span>NO {formatPercent(market.noPercentage)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${market.yesPercentage}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 text-sm">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Total pool
            </p>
            <p className="mt-1 font-semibold">
              {formatTokenAmount(market.totalPool, 2)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Stake min
            </p>
            <p className="mt-1 font-semibold">
              {formatTokenAmount(market.stakeMinimum, 2)}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}
