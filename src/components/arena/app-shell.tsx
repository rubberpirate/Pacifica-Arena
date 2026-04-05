import type { PropsWithChildren } from "react";
import { LivePriceBar } from "@/components/markets/live-price-bar";

function getPacificaNetwork() {
  return (process.env.PACIFICA_API_URL ?? "").includes("test-api") ||
    !(process.env.PACIFICA_API_URL ?? "")
    ? "testnet"
    : "mainnet";
}

export function ArenaAppShell({ children }: PropsWithChildren) {
  return (
    <>
      <LivePriceBar network={getPacificaNetwork()} />
      <div className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-10">
        {children}
      </div>
    </>
  );
}
