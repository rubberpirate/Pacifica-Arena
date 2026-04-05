"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { LoaderCircle, Medal, TimerReset } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTokenAmount } from "@/lib/market-utils";

type ChallengeCardData = {
  challenge: {
    end_time: string;
    id: string;
    prize_pool: string;
    start_time: string;
    status: string;
    tier: "bronze" | "silver" | "gold" | "diamond";
    title: string;
  };
  entryRequirement: string;
  isJoined: boolean;
  participantCount: number;
  timeRemaining: string;
  viewerEntry: {
    pnl: string;
    rank: number | null;
    sharpe_score: string;
  } | null;
};

const tierStyles = {
  bronze: "bg-amber-100 text-amber-900",
  diamond: "bg-cyan-100 text-cyan-900",
  gold: "bg-yellow-100 text-yellow-900",
  silver: "bg-slate-200 text-slate-900",
} as const;

export function ChallengeLeagueDashboard() {
  const { authenticated, user } = usePrivy();
  const { wallets } = useSolanaWallets();
  const [challenges, setChallenges] = useState<ChallengeCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingJoinId, setPendingJoinId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [scoringBusy, setScoringBusy] = useState(false);

  const walletAddress = useMemo(() => wallets[0]?.address ?? null, [wallets]);

  async function loadChallenges() {
    setLoading(true);

    try {
      const query = walletAddress
        ? `?walletAddress=${encodeURIComponent(walletAddress)}`
        : "";
      const response = await fetch(`/api/challenges${query}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        challenges?: ChallengeCardData[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to load challenges.");
      }

      setChallenges(payload.challenges ?? []);
      setMessage(null);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to load challenges.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadChallenges();
  }, [walletAddress]);

  async function joinChallenge(challengeId: string) {
    if (!authenticated || !user?.id || !walletAddress) {
      setMessage("Login first to join the weekly league.");
      return;
    }

    setPendingJoinId(challengeId);

    try {
      const response = await fetch(`/api/challenges/${challengeId}/join`, {
        body: JSON.stringify({
          privyId: user.id,
          username: null,
          avatar: null,
          walletAddress,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to join challenge.");
      }

      setMessage("Challenge joined. Your provisional rank is now visible.");
      await loadChallenges();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to join challenge.",
      );
    } finally {
      setPendingJoinId(null);
    }
  }

  async function runScoring() {
    setScoringBusy(true);

    try {
      const response = await fetch("/api/scoring", {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Scoring refresh failed.");
      }

      setMessage("Challenge scoring refreshed.");
      await loadChallenges();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Scoring refresh failed.",
      );
    } finally {
      setScoringBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-[2rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)]">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
            Challenge League
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Weekly tiers for traders who want ranked pressure, not passive
            browsing.
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground">
            Join the bracket, refresh Sharpe scoring, and track your weekly
            ladder without leaving the arena.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={() => void runScoring()}
            disabled={scoringBusy}
          >
            <TimerReset className="h-4 w-4" />
            {scoringBusy ? "Scoring..." : "Refresh scoring"}
          </Button>
          <Button asChild variant="ghost">
            <Link href="/leaderboard">Open leaderboard</Link>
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
          Loading this week&apos;s challenge lanes...
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {challenges.map((entry) => (
            <article
              key={entry.challenge.id}
              className="rounded-[2rem] border border-border/70 bg-card/88 p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${tierStyles[entry.challenge.tier]}`}
                  >
                    {entry.challenge.tier}
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight">
                    {entry.challenge.title}
                  </h2>
                  <p className="max-w-xl text-sm leading-6 text-muted-foreground">
                    {entry.entryRequirement}
                  </p>
                </div>

                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 px-4 py-3 text-right">
                  <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                    Prize pool
                  </p>
                  <p className="mt-2 text-2xl font-semibold">
                    {formatTokenAmount(entry.challenge.prize_pool, 0)}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Time remaining
                  </p>
                  <p className="mt-2 text-lg font-semibold">{entry.timeRemaining}</p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Participants
                  </p>
                  <p className="mt-2 text-lg font-semibold">
                    {entry.participantCount}
                  </p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Entry lane
                  </p>
                  <p className="mt-2 text-lg font-semibold">
                    {authenticated ? "Ready" : "Login required"}
                  </p>
                </div>
              </div>

              {entry.viewerEntry ? (
                <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[1.5rem] border border-primary/20 bg-primary/8 px-4 py-4 text-sm">
                  <Medal className="h-4 w-4 text-primary" />
                  <span>
                    Your rank:{" "}
                    <span className="font-semibold">
                      {entry.viewerEntry.rank ? `#${entry.viewerEntry.rank}` : "Pending"}
                    </span>
                  </span>
                  <span className="text-muted-foreground">
                    Sharpe {Number(entry.viewerEntry.sharpe_score).toFixed(2)}
                  </span>
                  <span className="text-muted-foreground">
                    PnL {formatTokenAmount(entry.viewerEntry.pnl, 2)}
                  </span>
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-3">
                <Button
                  onClick={() => void joinChallenge(entry.challenge.id)}
                  disabled={
                    entry.isJoined || pendingJoinId === entry.challenge.id
                  }
                >
                  {entry.isJoined
                    ? "Joined"
                    : pendingJoinId === entry.challenge.id
                      ? "Joining..."
                      : "Join challenge"}
                </Button>
                {!authenticated ? (
                  <Button asChild variant="outline">
                    <Link href="/login">Open login</Link>
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
