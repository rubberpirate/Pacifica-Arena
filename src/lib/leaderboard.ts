import type { Database } from "@/types/database";
import { getChallengeLeaderboard } from "@/lib/challenges";
import { getCopyTradingBuilderCode } from "@/lib/copy-trading";
import { parseNumeric } from "@/lib/market-utils";
import { getBuilderLeaderboard } from "@/lib/pacifica";
import { getHumanLeaderboardBase } from "@/lib/profiles";
import { createSupabaseServerClient } from "@/lib/supabase";

type AgentRecord = Database["public"]["Tables"]["agents"]["Row"];

export type HumanLeaderboardRow = {
  followerCount: number;
  name: string;
  pnl: number;
  rank: number;
  sharpe: number;
  userId: string;
  winRate: number;
};

export type AgentLeaderboardRow = {
  followerCount: number;
  name: string;
  rank: number;
  roi: number;
  sharpe: number;
  userId: string;
  winRate: number;
};

export type BuilderLeaderboardRow = {
  followerCount: number;
  name: string;
  pnl: number;
  rank: number;
  sharpe: number;
  userId: string | null;
  winRate: number;
};

function asNumericInput(value: unknown) {
  return typeof value === "number" || typeof value === "string" ? value : undefined;
}

function parseBuilderLeaderboardRow(
  row: Record<string, unknown>,
  index: number,
  usersByWallet: Map<string, string>,
): BuilderLeaderboardRow {
  const walletAddress = String(row.account ?? row.wallet_address ?? "").trim();

  return {
    followerCount: parseNumeric(
      asNumericInput(row.follower_count ?? row.followers ?? row.total_followers),
    ),
    name:
      String(
        row.name ?? row.username ?? row.account ?? row.wallet_address ?? `Trader ${index + 1}`,
      ) || `Trader ${index + 1}`,
    pnl: parseNumeric(asNumericInput(row.pnl ?? row.total_pnl ?? row.realized_pnl)),
    rank: parseNumeric(asNumericInput(row.rank), index + 1),
    sharpe: parseNumeric(asNumericInput(row.sharpe ?? row.sharpe_score)),
    userId: walletAddress ? usersByWallet.get(walletAddress) ?? null : null,
    winRate: parseNumeric(asNumericInput(row.win_rate ?? row.winRate)),
  };
}

async function getAgentLeaderboardRows() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agents")
    .select("*")
    .order("win_rate", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const agents = (data ?? []) as AgentRecord[];

  if (agents.length === 0) {
    return [
      {
        followerCount: 42,
        name: "Funding Fade",
        rank: 1,
        roi: 18.4,
        sharpe: 1.92,
        userId: "placeholder-1",
        winRate: 61,
      },
      {
        followerCount: 27,
        name: "Crowd Divergence",
        rank: 2,
        roi: 11.2,
        sharpe: 1.46,
        userId: "placeholder-2",
        winRate: 57,
      },
      {
        followerCount: 18,
        name: "Volatility Scout",
        rank: 3,
        roi: 8.8,
        sharpe: 1.21,
        userId: "placeholder-3",
        winRate: 54,
      },
    ] as AgentLeaderboardRow[];
  }

  return agents.map((agent, index) => ({
    followerCount: agent.follower_count,
    name: agent.name,
    rank: index + 1,
    roi: parseNumeric(agent.roi),
    sharpe: parseNumeric(agent.roi),
    userId: agent.id,
    winRate: parseNumeric(agent.win_rate),
  })) as AgentLeaderboardRow[];
}

export async function getLeaderboardPayload() {
  const [humanBaseRows, agentRows, challengeLeaderboard] = await Promise.all([
    getHumanLeaderboardBase(),
    getAgentLeaderboardRows(),
    getChallengeLeaderboard(),
  ]);
  const humanUsersByWallet = new Map(
    humanBaseRows.map((row) => [row.user.wallet_address, row.user.id]),
  );
  const humanRows = humanBaseRows
    .slice()
    .sort((left, right) => right.sharpe - left.sharpe || right.pnl - left.pnl)
    .map((row, index) => ({
      followerCount: row.followerCount,
      name: row.name,
      pnl: row.pnl,
      rank: index + 1,
      sharpe: row.sharpe,
      userId: row.user.id,
      winRate: row.winRate,
    })) as HumanLeaderboardRow[];
  const builderCode = getCopyTradingBuilderCode();
  const builderRows =
    builderCode
      ? await getBuilderLeaderboard(builderCode)
          .then((rows) =>
            rows.map((row, index) =>
              parseBuilderLeaderboardRow(
                row as Record<string, unknown>,
                index,
                humanUsersByWallet,
              ),
            ),
          )
          .catch(() => [])
      : [];

  return {
    agents: agentRows,
    builderCode,
    builderRows,
    challenge: challengeLeaderboard.challenge,
    challengeRows: challengeLeaderboard.rows.map((row) => ({
      challengeTitle: row.challenge.title,
      followerCount: 0,
      name:
        row.user?.username ??
        row.user?.wallet_address.slice(0, 10) ??
        "Arena trader",
      pnl: row.pnl,
      rank: row.entry.rank ?? 0,
      sharpe: row.sharpe,
      userId: row.user?.id ?? row.entry.user_id,
      winRate: 0,
    })),
    humans: humanRows,
  };
}
