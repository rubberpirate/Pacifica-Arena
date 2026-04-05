import Link from "next/link";
import { getMarkPrices, PACIFICA_TESTNET_API_URL } from "@/lib/pacifica";

async function loadShellPrices() {
  try {
    const prices = await getMarkPrices({
      baseUrl: process.env.PACIFICA_API_URL ?? PACIFICA_TESTNET_API_URL,
      symbols: ["BTC", "ETH", "SOL"],
    });
    const wantedSymbols = new Set(["BTC", "ETH", "SOL"]);

    return prices.filter((price) => wantedSymbols.has(price.symbol));
  } catch {
    return [];
  }
}

export default async function Home() {
  const prices = await loadShellPrices();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-10 px-6 py-10 sm:px-10">
      <section className="overflow-hidden rounded-[2rem] border border-border/70 bg-card/90 p-8 shadow-[0_24px_80px_-48px_rgba(15,23,42,0.45)] backdrop-blur">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <p className="text-sm font-medium uppercase tracking-[0.28em] text-muted-foreground">
              Pacifica Hackathon Foundation
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Prediction Arena foundation, with auth, data plumbing, and
              Pacifica connectivity in place.
            </h1>
            <p className="max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              This shell keeps the UI intentionally small while the core
              building blocks land first: Privy onboarding, Supabase schema,
              Pacifica REST and WebSocket clients, and builder-code signing.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/markets"
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-sm hover:opacity-90"
            >
              Open Markets
            </Link>
            <Link
              href="/challenges"
              className="inline-flex items-center justify-center rounded-full border border-border bg-background/80 px-5 py-3 text-sm font-medium text-foreground hover:bg-accent/30"
            >
              Open Challenges
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full border border-border bg-background/80 px-5 py-3 text-sm font-medium text-foreground hover:bg-accent/30"
            >
              Open Login
            </Link>
            <a
              href="/api/pacifica/mark-prices?symbols=BTC,ETH,SOL&network=testnet"
              className="inline-flex items-center justify-center rounded-full border border-border bg-background/80 px-5 py-3 text-sm font-medium text-foreground hover:bg-accent/30"
            >
              Check Pacifica API
            </a>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {prices.length > 0 ? (
          prices.map((price) => (
            <article
              key={price.symbol}
              className="rounded-[1.5rem] border border-border/70 bg-card/85 p-5 backdrop-blur"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{price.symbol}</h2>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                  testnet-ready
                </span>
              </div>
              <p className="mt-4 text-3xl font-semibold tracking-tight">
                ${Number(price.mark_price).toLocaleString()}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Funding rate: {price.funding_rate}
              </p>
            </article>
          ))
        ) : (
          <article className="rounded-[1.5rem] border border-dashed border-border bg-card/80 p-6 text-sm text-muted-foreground md:col-span-3">
            Live Pacifica prices will appear here once the API is reachable.
          </article>
        )}
      </section>

      <section className="grid gap-4 rounded-[2rem] border border-border/70 bg-card/85 p-6 md:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Foundation included</h2>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
            <li>Next.js App Router shell with Tailwind and shadcn-ready aliases</li>
            <li>Privy social login flow with Solana embedded wallet creation</li>
            <li>Supabase schema migration and typed client helpers</li>
            <li>Pacifica mark price, trade history, leaderboard, and WebSocket helpers</li>
            <li>Deterministic Ed25519 signing plus builder approval utilities</li>
            <li>Prediction markets, challenge league, leaderboards, and copy-trade routes</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl font-semibold">Arena surfaces online</h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Markets now feed into the challenge league, live leaderboards, trader
            profiles, and a hackathon-safe copy-trading control plane.
          </p>
        </div>
      </section>
    </main>
  );
}
