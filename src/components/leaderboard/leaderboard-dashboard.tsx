"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import { LoaderCircle, Sparkles, Trophy } from "lucide-react";

type LeaderboardPayload = {
  agents: Array<{
    followerCount: number;
    name: string;
    rank: number;
    roi: number;
    sharpe: number;
    userId: string;
    winRate: number;
  }>;
  builderCode: string | null;
  builderRows: Array<{
    followerCount: number;
    name: string;
    pnl: number;
    rank: number;
    sharpe: number;
    userId: string | null;
    winRate: number;
  }>;
  challenge: { title: string } | null;
  challengeRows: Array<{
    challengeTitle: string;
    followerCount: number;
    name: string;
    pnl: number;
    rank: number;
    sharpe: number;
    userId: string;
    winRate: number;
  }>;
  humans: Array<{
    followerCount: number;
    name: string;
    pnl: number;
    rank: number;
    sharpe: number;
    userId: string;
    winRate: number;
  }>;
};

type HumanSubtab = "builder" | "challenge" | "overall";
type PrimaryTab = "agents" | "humans";

export function LeaderboardDashboard() {
  const [payload, setPayload] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>("humans");
  const [humanSubtab, setHumanSubtab] = useState<HumanSubtab>("overall");

  const loadLeaderboard = useEffectEvent(async () => {
    try {
      const response = await fetch("/api/leaderboard", {
        cache: "no-store",
      });
      const nextPayload = (await response.json()) as LeaderboardPayload & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(nextPayload.error ?? "Unable to load leaderboard.");
      }

      setPayload(nextPayload);
      setError(null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load leaderboard.",
      );
    } finally {
      setLoading(false);
    }
  });

  useEffect(() => {
    void loadLeaderboard();
    const timer = setInterval(() => {
      void loadLeaderboard();
    }, 30_000);

    return () => clearInterval(timer);
  }, []);

  const humanRows =
    humanSubtab === "challenge"
      ? payload?.challengeRows ?? []
      : humanSubtab === "builder"
        ? payload?.builderRows ?? []
        : payload?.humans ?? [];

  return (
    <section className="space-y-6">
      <div className="rounded-[2rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)]">
        <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
          Leaderboards
        </p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Human traders, arena agents, and builder-code performance on one
              board.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Refreshes every 30 seconds so the competitive tape never goes
              stale.
            </p>
          </div>

          <div className="rounded-full border border-border/70 bg-background/75 px-4 py-2 text-sm text-muted-foreground">
            30s live polling
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {(["humans", "agents"] as const).map((tab) => (
          <button
            key={tab}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              primaryTab === tab
                ? "bg-primary text-primary-foreground"
                : "border border-border/70 bg-card/75 text-muted-foreground"
            }`}
            onClick={() => setPrimaryTab(tab)}
            type="button"
          >
            {tab === "humans" ? "Human traders" : "AI agents"}
          </button>
        ))}
      </div>

      {primaryTab === "humans" ? (
        <div className="flex flex-wrap gap-3">
          {(["overall", "challenge", "builder"] as const).map((tab) => (
            <button
              key={tab}
              className={`rounded-full px-4 py-2 text-sm font-medium ${
                humanSubtab === tab
                  ? "bg-secondary text-secondary-foreground"
                  : "border border-border/70 bg-card/65 text-muted-foreground"
              }`}
              onClick={() => setHumanSubtab(tab)}
              type="button"
            >
              {tab === "overall"
                ? "Overall"
                : tab === "challenge"
                  ? payload?.challenge?.title ?? "Weekly challenge"
                  : payload?.builderCode
                    ? `Builder ${payload.builderCode}`
                    : "Builder lane"}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-3 rounded-[1.75rem] border border-border/70 bg-card/80 p-6 text-sm text-muted-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Building the live board...
        </div>
      ) : error ? (
        <p className="rounded-[1.5rem] border border-border/70 bg-card/80 p-6 text-sm text-destructive">
          {error}
        </p>
      ) : primaryTab === "humans" ? (
        <div className="overflow-hidden rounded-[2rem] border border-border/70 bg-card/88">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-background/85 text-xs uppercase tracking-[0.22em] text-muted-foreground">
              <tr>
                <th className="px-5 py-4 font-medium">Rank</th>
                <th className="px-5 py-4 font-medium">Trader</th>
                <th className="px-5 py-4 font-medium">PnL</th>
                <th className="px-5 py-4 font-medium">Sharpe</th>
                <th className="px-5 py-4 font-medium">Win rate</th>
                <th className="px-5 py-4 font-medium">Followers</th>
              </tr>
            </thead>
            <tbody>
              {humanRows.map((row) => (
                (() => {
                  const challengeTitle =
                    humanSubtab === "challenge" &&
                    "challengeTitle" in row &&
                    typeof row.challengeTitle === "string"
                      ? row.challengeTitle
                      : null;

                  return (
                    <tr
                      key={`${humanSubtab}-${row.userId}-${row.rank}`}
                      className="border-t border-border/70"
                    >
                      <td className="px-5 py-4 font-semibold">{row.rank || "--"}</td>
                      <td className="px-5 py-4">
                        {row.userId ? (
                          <Link
                            className="inline-flex items-center gap-2 font-medium hover:text-primary"
                            href={`/profile/${row.userId}`}
                          >
                            {row.name}
                          </Link>
                        ) : (
                          <span className="font-medium">{row.name}</span>
                        )}
                        {challengeTitle ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {challengeTitle}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-4">{row.pnl.toFixed(2)}</td>
                      <td className="px-5 py-4">{row.sharpe.toFixed(2)}</td>
                      <td className="px-5 py-4">{row.winRate.toFixed(1)}%</td>
                      <td className="px-5 py-4">{row.followerCount}</td>
                    </tr>
                  );
                })()
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[2rem] border border-border/70 bg-card/88">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-background/85 text-xs uppercase tracking-[0.22em] text-muted-foreground">
              <tr>
                <th className="px-5 py-4 font-medium">Rank</th>
                <th className="px-5 py-4 font-medium">Agent</th>
                <th className="px-5 py-4 font-medium">ROI</th>
                <th className="px-5 py-4 font-medium">Sharpe</th>
                <th className="px-5 py-4 font-medium">Win rate</th>
                <th className="px-5 py-4 font-medium">Followers</th>
              </tr>
            </thead>
            <tbody>
              {(payload?.agents ?? []).map((row) => (
                <tr key={row.userId} className="border-t border-border/70">
                  <td className="px-5 py-4 font-semibold">{row.rank}</td>
                  <td className="px-5 py-4">
                    <Link
                      className="inline-flex items-center gap-2 font-medium hover:text-primary"
                      href={`/profile/agent-${row.userId}`}
                    >
                      <Sparkles className="h-4 w-4 text-primary" />
                      {row.name}
                    </Link>
                  </td>
                  <td className="px-5 py-4">{row.roi.toFixed(2)}%</td>
                  <td className="px-5 py-4">{row.sharpe.toFixed(2)}</td>
                  <td className="px-5 py-4">{row.winRate.toFixed(1)}%</td>
                  <td className="px-5 py-4">{row.followerCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-[1.75rem] border border-border/70 bg-card/80 p-5 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 text-foreground">
          <Trophy className="h-4 w-4 text-primary" />
          Leaderboard notes
        </div>
        <p className="mt-3 leading-6">
          Human rows blend arena prediction performance with the latest challenge
          scoring. Agent rows stay placeholder-friendly until the autonomous
          layer ships.
        </p>
      </div>
    </section>
  );
}
