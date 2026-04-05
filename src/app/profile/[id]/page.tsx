import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, Sparkles, Trophy, Wallet } from "lucide-react";
import { FollowCopyButton } from "@/components/profile/follow-copy-button";
import { formatDateTime } from "@/lib/market-utils";
import { getAgentProfileData, getHumanProfileData } from "@/lib/profiles";

export const dynamic = "force-dynamic";

type ProfilePageProps = {
  params: Promise<{ id: string }>;
};

const AGENT_PLACEHOLDERS = {
  "placeholder-1": {
    description: "Fades aggressive funding and rides mean reversion on Pacifica majors.",
    followerCount: 42,
    name: "Funding Fade",
    roi: 18.4,
    sharpe: 1.92,
    winRate: 61,
  },
  "placeholder-2": {
    description: "Flags crowd-vs-agent divergence and leans into contrarian moves.",
    followerCount: 27,
    name: "Crowd Divergence",
    roi: 11.2,
    sharpe: 1.46,
    winRate: 57,
  },
  "placeholder-3": {
    description: "Scans volatility compression and breaks out with smaller, faster size.",
    followerCount: 18,
    name: "Volatility Scout",
    roi: 8.8,
    sharpe: 1.21,
    winRate: 54,
  },
} as const;

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { id } = await params;

  if (id.startsWith("agent-")) {
    const agentId = id.replace(/^agent-/, "");
    const placeholder = AGENT_PLACEHOLDERS[agentId as keyof typeof AGENT_PLACEHOLDERS];
    const data = await getAgentProfileData(agentId);
    const agent = data.agent;

    if (!agent && !placeholder) {
      notFound();
    }

    return (
      <main className="space-y-8">
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to leaderboard
        </Link>

        <section className="rounded-[2rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)]">
          <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
            Agent profile
          </p>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl space-y-4">
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                {agent?.name ?? placeholder?.name}
              </h1>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground">
                {placeholder?.description ??
                  "Arena agent profile placeholder until autonomous execution lands."}
              </p>
            </div>
            <div className="rounded-[1.75rem] border border-border/70 bg-background/75 px-5 py-4 text-sm text-muted-foreground">
              <p>Win rate: {(agent ? Number(agent.win_rate) : placeholder?.winRate)?.toFixed(1)}%</p>
              <p className="mt-1">Sharpe: {(agent ? Number(agent.roi) : placeholder?.sharpe)?.toFixed(2)}</p>
              <p className="mt-1">Followers: {agent?.follower_count ?? placeholder?.followerCount}</p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const profile = await getHumanProfileData(id);

  if (!profile) {
    notFound();
  }

  return (
    <main className="space-y-8">
      <Link
        href="/leaderboard"
        className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to leaderboard
      </Link>

      <section className="rounded-[2rem] border border-border/70 bg-card/88 p-8 shadow-[0_24px_90px_-56px_rgba(15,23,42,0.45)]">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs uppercase tracking-[0.26em] text-muted-foreground">
              Trader profile
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              {profile.user.username ?? "Arena trader"}
            </h1>
            <p className="max-w-2xl text-base leading-7 text-muted-foreground">
              Wallet {profile.user.wallet_address}. This view blends challenge
              scoring, recent Pacifica trades, and local prediction-market
              activity.
            </p>
          </div>

          <div className="space-y-3">
            <FollowCopyButton leaderId={profile.user.id} />
            <div className="rounded-[1.5rem] border border-border/70 bg-background/75 px-4 py-3 text-sm text-muted-foreground">
              Followers: <span className="font-medium text-foreground">{profile.followerCount}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-5">
          <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Win rate</p>
            <p className="mt-2 text-2xl font-semibold">{profile.stats.winRate.toFixed(1)}%</p>
          </article>
          <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Total PnL</p>
            <p className="mt-2 text-2xl font-semibold">{profile.stats.totalPnl.toFixed(2)}</p>
          </article>
          <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Sharpe</p>
            <p className="mt-2 text-2xl font-semibold">{profile.stats.sharpe.toFixed(2)}</p>
          </article>
          <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Active positions</p>
            <p className="mt-2 text-2xl font-semibold">{profile.stats.activePositions}</p>
          </article>
          <article className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Prediction streak</p>
            <p className="mt-2 text-2xl font-semibold">{profile.stats.predictionStreak}</p>
          </article>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
          <div className="flex items-center gap-3">
            <Wallet className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Recent Pacifica trades</h2>
          </div>
          <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-border/70">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-background/85 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-4 font-medium">Symbol</th>
                  <th className="px-4 py-4 font-medium">Side</th>
                  <th className="px-4 py-4 font-medium">PnL</th>
                  <th className="px-4 py-4 font-medium">Placed</th>
                </tr>
              </thead>
              <tbody>
                {profile.recentTrades.map((trade) => (
                  <tr key={trade.id} className="border-t border-border/70">
                    <td className="px-4 py-4 font-medium">{trade.symbol}</td>
                    <td className="px-4 py-4 uppercase">{trade.side}</td>
                    <td className="px-4 py-4">{trade.pnl.toFixed(2)}</td>
                    <td className="px-4 py-4 text-muted-foreground">
                      {formatDateTime(new Date(trade.timestamp))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
            <div className="flex items-center gap-3">
              <Trophy className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">Active prediction positions</h2>
            </div>
            <div className="mt-5 space-y-3">
              {profile.activePositions.map((entry) => (
                <Link
                  key={entry.position.id}
                  href={`/markets/${entry.market.id}`}
                  className="block rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4 hover:bg-background"
                >
                  <p className="font-medium">{entry.market.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {entry.position.side.toUpperCase()} · {entry.position.stake_amount}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
            <div className="flex items-center gap-3">
              <BadgeCheck className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">Badge showcase</h2>
            </div>
            <div className="mt-5 space-y-3">
              {profile.badges.map((badge) => (
                <div
                  key={badge.id}
                  className="rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4"
                >
                  <p className="font-medium">{badge.badge_type}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {badge.metadata_uri ?? "Metadata pending"}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">Challenge entries</h2>
            </div>
            <div className="mt-5 space-y-3">
              {profile.challengeEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4 text-sm text-muted-foreground"
                >
                  Rank {entry.rank ?? "--"} · Sharpe {Number(entry.sharpe_score).toFixed(2)} · PnL {Number(entry.pnl).toFixed(2)}
                </div>
              ))}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
