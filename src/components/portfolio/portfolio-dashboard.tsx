"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { BadgeCheck, LoaderCircle, Repeat2, Shield, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

type PortfolioPayload = {
  copyTrading: {
    copiedTrades: Array<{
      created_at: string;
      error_message: string | null;
      follower_amount: string;
      id: string;
      source_trade_id: string;
      status: string;
      symbol: string;
    }>;
    credential: {
      agent_wallet: string | null;
      allocation_ratio: string;
      is_enabled: boolean;
      pacifica_account: string;
      slippage_percent: string;
    } | null;
    following: Array<{
      leader: {
        id: string;
        username: string | null;
        wallet_address: string;
      } | null;
      relation: {
        created_at: string;
        id: string;
      };
    }>;
  };
  portfolio: {
    activeChallenge: {
      entry: {
        pnl: string;
        rank: number | null;
        sharpe_score: string;
      };
    } | null;
    portfolioSeries: Array<{
      label: string;
      value: number;
    }>;
    profile: {
      activePositions: Array<{
        market: {
          id: string;
          title: string;
        };
        position: {
          id: string;
          stake_amount: string;
          side: string;
        };
      }>;
      badges: Array<{
        badge_type: string;
        id: string;
        metadata_uri: string | null;
      }>;
      challengeEntries: Array<{
        id: string;
        pnl: string;
        rank: number | null;
        sharpe_score: string;
      }>;
      followerCount: number;
      stats: {
        activePositions: number;
        predictionStreak: number;
        sharpe: number;
        totalPnl: number;
        winRate: number;
      };
    } | null;
  };
};

export function PortfolioDashboard() {
  const { authenticated, user } = usePrivy();
  const { wallets } = useSolanaWallets();
  const walletAddress = useMemo(() => wallets[0]?.address ?? null, [wallets]);
  const [payload, setPayload] = useState<PortfolioPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [savingCredentials, setSavingCredentials] = useState(false);
  const [syncingCopyTrades, setSyncingCopyTrades] = useState(false);
  const [form, setForm] = useState({
    agentWallet: "",
    allocationRatio: "1",
    isEnabled: true,
    pacificaAccount: "",
    privateKey: "",
    slippagePercent: "0.5",
  });

  async function loadPortfolio() {
    if (!authenticated || !user?.id || !walletAddress) {
      setLoading(false);
      setPayload(null);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/portfolio?privyId=${encodeURIComponent(user.id)}&walletAddress=${encodeURIComponent(walletAddress)}`,
        { cache: "no-store" },
      );
      const nextPayload = (await response.json()) as PortfolioPayload & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(nextPayload.error ?? "Unable to load portfolio.");
      }

      setPayload(nextPayload);
      setForm((current) => ({
        agentWallet:
          nextPayload.copyTrading.credential?.agent_wallet ?? current.agentWallet,
        allocationRatio:
          nextPayload.copyTrading.credential?.allocation_ratio ?? current.allocationRatio,
        isEnabled:
          nextPayload.copyTrading.credential?.is_enabled ?? current.isEnabled,
        pacificaAccount:
          nextPayload.copyTrading.credential?.pacifica_account ??
          walletAddress ??
          current.pacificaAccount,
        privateKey: current.privateKey,
        slippagePercent:
          nextPayload.copyTrading.credential?.slippage_percent ??
          current.slippagePercent,
      }));
      setMessage(null);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to load portfolio.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPortfolio();
  }, [authenticated, user?.id, walletAddress]);

  async function saveCredentials() {
    if (!authenticated || !user?.id || !walletAddress) {
      setMessage("Login first to attach copy-trading credentials.");
      return;
    }

    setSavingCredentials(true);

    try {
      const response = await fetch("/api/copy-credentials", {
        body: JSON.stringify({
          agentWallet: form.agentWallet || null,
          allocationRatio: Number(form.allocationRatio),
          isEnabled: form.isEnabled,
          pacificaAccount: form.pacificaAccount,
          privateKey: form.privateKey,
          privyId: user.id,
          slippagePercent: Number(form.slippagePercent),
          walletAddress,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const nextPayload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(
          nextPayload.error ?? "Unable to save copy-trading credentials.",
        );
      }

      setMessage("Copy-trading signer saved for testnet execution.");
      setForm((current) => ({
        ...current,
        privateKey: "",
      }));
      await loadPortfolio();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save copy-trading credentials.",
      );
    } finally {
      setSavingCredentials(false);
    }
  }

  async function runCopySync() {
    setSyncingCopyTrades(true);

    try {
      const response = await fetch("/api/copy-trading", {
        method: "POST",
      });
      const nextPayload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(nextPayload.error ?? "Copy sync failed.");
      }

      setMessage("Copy-trading poll executed.");
      await loadPortfolio();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Copy sync failed.");
    } finally {
      setSyncingCopyTrades(false);
    }
  }

  const chartMax = Math.max(
    ...(payload?.portfolio.portfolioSeries.map((point) => Math.abs(point.value)) ??
      [1]),
    1,
  );

  if (!authenticated) {
    return (
      <section className="rounded-[2rem] border border-border/70 bg-card/88 p-8">
        <p className="text-sm text-muted-foreground">
          Login to inspect your portfolio, followed traders, and copy-trade
          credentials.
        </p>
        <Button asChild className="mt-4">
          <Link href="/login">Open login</Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="rounded-[2rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
              My Portfolio
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Your arena positions, league standing, and copy-trade control
              plane.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-muted-foreground">
              Use this page to wire a testnet Pacifica signer for follower
              execution, then manually trigger the copy poll while the backend
              automation is still in hackathon mode.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={() => void runCopySync()}
            disabled={syncingCopyTrades}
          >
            <Repeat2 className="h-4 w-4" />
            {syncingCopyTrades ? "Polling..." : "Run copy poll"}
          </Button>
        </div>
      </div>

      {message ? (
        <p className="rounded-2xl border border-border/70 bg-background/70 px-4 py-3 text-sm text-muted-foreground">
          {message}
        </p>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-3 rounded-[1.75rem] border border-border/70 bg-card/80 p-6 text-sm text-muted-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Loading your arena portfolio...
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-6">
            <section className="grid gap-4 md:grid-cols-4">
              <article className="rounded-[1.75rem] border border-border/70 bg-card/88 p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Total PnL
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {payload?.portfolio.profile?.stats.totalPnl.toFixed(2) ?? "0.00"}
                </p>
              </article>
              <article className="rounded-[1.75rem] border border-border/70 bg-card/88 p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Sharpe
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {payload?.portfolio.profile?.stats.sharpe.toFixed(2) ?? "0.00"}
                </p>
              </article>
              <article className="rounded-[1.75rem] border border-border/70 bg-card/88 p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Win rate
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {payload?.portfolio.profile?.stats.winRate.toFixed(1) ?? "0.0"}%
                </p>
              </article>
              <article className="rounded-[1.75rem] border border-border/70 bg-card/88 p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Active rank
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {payload?.portfolio.activeChallenge?.entry.rank
                    ? `#${payload.portfolio.activeChallenge.entry.rank}`
                    : "--"}
                </p>
              </article>
            </section>

            <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
              <h2 className="text-xl font-semibold">P&amp;L track</h2>
              <div className="mt-6 flex h-48 items-end gap-3">
                {(payload?.portfolio.portfolioSeries ?? []).map((point) => {
                  const height = `${Math.max((Math.abs(point.value) / chartMax) * 100, 8)}%`;

                  return (
                    <div key={point.label} className="flex flex-1 flex-col items-center gap-2">
                      <div
                        className={`w-full rounded-t-2xl ${
                          point.value >= 0 ? "bg-primary/75" : "bg-destructive/65"
                        }`}
                        style={{ height }}
                      />
                      <div className="text-center text-[11px] leading-4 text-muted-foreground">
                        {point.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
              <h2 className="text-xl font-semibold">Active prediction positions</h2>
              <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-border/70">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-background/85 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    <tr>
                      <th className="px-4 py-4 font-medium">Market</th>
                      <th className="px-4 py-4 font-medium">Side</th>
                      <th className="px-4 py-4 font-medium">Stake</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(payload?.portfolio.profile?.activePositions ?? []).map((entry) => (
                      <tr key={entry.position.id} className="border-t border-border/70">
                        <td className="px-4 py-4">
                          <Link href={`/markets/${entry.market.id}`} className="font-medium hover:text-primary">
                            {entry.market.title}
                          </Link>
                        </td>
                        <td className="px-4 py-4 uppercase">{entry.position.side}</td>
                        <td className="px-4 py-4">{entry.position.stake_amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
              <h2 className="text-xl font-semibold">Following list</h2>
              <div className="mt-5 space-y-3">
                {(payload?.copyTrading.following ?? []).map((entry) => (
                  <div
                    key={entry.relation.id}
                    className="flex items-center justify-between rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4"
                  >
                    <div>
                      <p className="font-medium">
                        {entry.leader?.username ?? "Arena trader"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {entry.leader?.wallet_address ?? "Wallet unavailable"}
                      </p>
                    </div>
                    <Link href={`/profile/${entry.leader?.id ?? ""}`} className="text-sm font-medium text-primary hover:opacity-80">
                      View profile
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold">Copy execution signer</h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Hackathon-only testnet helper. Store a Pacifica API signer here
                so follower trades can be signed server-side during copy
                execution.
              </p>

              <div className="mt-5 grid gap-4">
                <label className="space-y-2 text-sm">
                  <span className="font-medium">Pacifica account</span>
                  <input
                    className="w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 outline-none"
                    value={form.pacificaAccount}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        pacificaAccount: event.target.value,
                      }))
                    }
                    placeholder={walletAddress ?? ""}
                  />
                </label>
                <label className="space-y-2 text-sm">
                  <span className="font-medium">Agent wallet</span>
                  <input
                    className="w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 outline-none"
                    value={form.agentWallet}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        agentWallet: event.target.value,
                      }))
                    }
                    placeholder="Optional Pacifica agent wallet"
                  />
                </label>
                <label className="space-y-2 text-sm">
                  <span className="font-medium">Private key</span>
                  <textarea
                    className="min-h-28 w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 outline-none"
                    value={form.privateKey}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        privateKey: event.target.value,
                      }))
                    }
                    placeholder="Base58 testnet signer only"
                  />
                </label>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="space-y-2 text-sm">
                    <span className="font-medium">Allocation ratio</span>
                    <input
                      className="w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 outline-none"
                      value={form.allocationRatio}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          allocationRatio: event.target.value,
                        }))
                      }
                      type="number"
                      step="0.01"
                    />
                  </label>
                  <label className="space-y-2 text-sm">
                    <span className="font-medium">Slippage percent</span>
                    <input
                      className="w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 outline-none"
                      value={form.slippagePercent}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          slippagePercent: event.target.value,
                        }))
                      }
                      type="number"
                      step="0.01"
                    />
                  </label>
                </div>
                <label className="inline-flex items-center gap-3 text-sm text-muted-foreground">
                  <input
                    checked={form.isEnabled}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        isEnabled: event.target.checked,
                      }))
                    }
                    type="checkbox"
                  />
                  Enable copy execution for this account
                </label>
                <Button onClick={() => void saveCredentials()} disabled={savingCredentials}>
                  <Wallet className="h-4 w-4" />
                  {savingCredentials ? "Saving..." : "Save signer"}
                </Button>
              </div>
            </section>

            <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
              <div className="flex items-center gap-3">
                <BadgeCheck className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold">Badge collection</h2>
              </div>
              <div className="mt-5 grid gap-3">
                {(payload?.portfolio.profile?.badges ?? []).map((badge) => (
                  <div
                    key={badge.id}
                    className="rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4"
                  >
                    <p className="font-medium">{badge.badge_type}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {badge.metadata_uri ?? "Off-chain badge metadata pending"}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
              <h2 className="text-xl font-semibold">Copied trade log</h2>
              <div className="mt-5 space-y-3">
                {(payload?.copyTrading.copiedTrades ?? []).map((trade) => (
                  <div
                    key={trade.id}
                    className="rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-medium">
                        {trade.symbol} · {trade.follower_amount}
                      </p>
                      <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        {trade.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Source trade: {trade.source_trade_id}
                    </p>
                    {trade.error_message ? (
                      <p className="mt-2 text-sm text-destructive">
                        {trade.error_message}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </section>
  );
}
