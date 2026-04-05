"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { RadioTower, Waves } from "lucide-react";
import {
  PacificaWebSocket,
  type PacificaMarkPrice,
} from "@/lib/pacifica";
import { formatTokenAmount } from "@/lib/market-utils";

type LivePriceBarProps = {
  network: "mainnet" | "testnet";
};

const TRACKED_SYMBOLS = ["BTC", "ETH", "SOL"];

export function LivePriceBar({ network }: LivePriceBarProps) {
  const [prices, setPrices] = useState<Record<string, PacificaMarkPrice>>({});
  const [status, setStatus] = useState<"connecting" | "live" | "polling">(
    "connecting",
  );

  const applyPrice = useEffectEvent((price: PacificaMarkPrice) => {
    setPrices((currentPrices) => ({
      ...currentPrices,
      [price.symbol.toUpperCase()]: price,
    }));
  });

  const refreshPrices = useEffectEvent(async () => {
    const response = await fetch(
      `/api/pacifica/mark-prices?symbols=${TRACKED_SYMBOLS.join(",")}&network=${network}`,
      { cache: "no-store" },
    );
    const payload = (await response.json()) as {
      prices?: PacificaMarkPrice[];
    };

    for (const price of payload.prices ?? []) {
      applyPrice(price);
    }
  });

  useEffect(() => {
    let cancelled = false;
    let pollingTimer: ReturnType<typeof setInterval> | null = null;

    function stopPolling() {
      if (pollingTimer) {
        clearInterval(pollingTimer);
        pollingTimer = null;
      }
    }

    function startPolling() {
      if (cancelled || pollingTimer) {
        return;
      }

      setStatus("polling");
      void refreshPrices();
      pollingTimer = setInterval(() => {
        void refreshPrices();
      }, 30_000);
    }

    const socket = new PacificaWebSocket({
      preferTestnet: network === "testnet",
    });

    const unsubscribeOpen = socket.on("open", () => {
      if (cancelled) {
        return;
      }

      setStatus("live");
      stopPolling();
    });
    const unsubscribePrice = socket.on("mark_price", applyPrice);
    const unsubscribeClose = socket.on("close", startPolling);
    const unsubscribeError = socket.on("error", startPolling);

    void refreshPrices();

    try {
      socket.connect();
      socket.subscribeMarkPrices();
    } catch {
      startPolling();
    }

    return () => {
      cancelled = true;
      stopPolling();
      unsubscribeOpen();
      unsubscribePrice();
      unsubscribeClose();
      unsubscribeError();
      socket.disconnect();
    };
  }, [network]);

  const statusLabel = useMemo(() => {
    if (status === "live") {
      return "Realtime";
    }

    if (status === "polling") {
      return "REST fallback";
    }

    return "Connecting";
  }, [status]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-6 py-4 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/markets"
            className="flex items-center gap-3 text-sm font-semibold tracking-[0.16em] text-foreground uppercase"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Waves className="h-5 w-5" />
            </span>
            Pacifica Prediction Arena
          </Link>

            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link className="rounded-full px-3 py-2 hover:bg-card" href="/">
                Shell
              </Link>
              <Link className="rounded-full px-3 py-2 hover:bg-card" href="/markets">
                Markets
              </Link>
              <Link className="rounded-full px-3 py-2 hover:bg-card" href="/challenges">
                Challenges
              </Link>
              <Link className="rounded-full px-3 py-2 hover:bg-card" href="/leaderboard">
                Leaderboard
              </Link>
              <Link className="rounded-full px-3 py-2 hover:bg-card" href="/portfolio">
                Portfolio
              </Link>
              <Link className="rounded-full px-3 py-2 hover:bg-card" href="/login">
                Login
              </Link>
            </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-3 py-2 text-xs font-medium text-muted-foreground">
            <RadioTower className="h-3.5 w-3.5" />
            {statusLabel}
          </span>

          {TRACKED_SYMBOLS.map((symbol) => {
            const price = prices[symbol];

            return (
              <div
                key={symbol}
                className="min-w-[7.5rem] rounded-full border border-border/70 bg-card/85 px-4 py-2"
              >
                <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
                  <span>{symbol}</span>
                  <span className="text-[0.65rem] uppercase tracking-[0.16em]">
                    {network}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold tracking-tight">
                  {price ? formatTokenAmount(price.mark_price, 2) : "--"}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </header>
  );
}
