import type { Database } from "@/types/database";
import {
  getArenaUserById,
  getArenaUserByPrivyId,
  upsertArenaUser,
  type ArenaUserRecord,
} from "@/lib/arena-users";
import { getChallengeLeaderboard } from "@/lib/challenges";
import {
  computePayoutAmount,
  formatDateTime,
  getWinningSide,
  parseNumeric,
} from "@/lib/market-utils";
import { getTradeHistory } from "@/lib/pacifica";
import { normalizePacificaTrade } from "@/lib/scoring";
import { createSupabaseServerClient } from "@/lib/supabase";

type AgentRecord = Database["public"]["Tables"]["agents"]["Row"];
type BadgeRecord = Database["public"]["Tables"]["badges"]["Row"];
type ChallengeEntryRecord = Database["public"]["Tables"]["challenge_entries"]["Row"];
type CopyRelationRecord = Database["public"]["Tables"]["copy_relations"]["Row"];
type MarketRecord = Database["public"]["Tables"]["markets"]["Row"];
type PositionRecord = Database["public"]["Tables"]["positions"]["Row"];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ActivePredictionPosition = {
  market: MarketRecord;
  position: PositionRecord;
};

export type HumanProfileData = {
  activePositions: ActivePredictionPosition[];
  badges: BadgeRecord[];
  challengeEntries: ChallengeEntryRecord[];
  followerCount: number;
  recentTrades: ReturnType<typeof normalizePacificaTrade>[];
  stats: {
    activePositions: number;
    predictionStreak: number;
    sharpe: number;
    totalPnl: number;
    winRate: number;
  };
  user: ArenaUserRecord;
};

export type AgentProfileData = {
  agent: AgentRecord | null;
};

function computePredictionStreak(
  positions: PositionRecord[],
  marketsById: Map<string, MarketRecord>,
) {
  const resolvedPositions = positions
    .map((position) => ({
      market: marketsById.get(position.market_id),
      position,
    }))
    .filter(
      (entry): entry is { market: MarketRecord; position: PositionRecord } =>
        Boolean(entry.market?.status === "resolved"),
    )
    .sort(
      (left, right) =>
        new Date(right.position.created_at).getTime() -
        new Date(left.position.created_at).getTime(),
    );

  let streak = 0;

  for (const entry of resolvedPositions) {
    const market = entry.market;

    if (!market.resolution_price) {
      break;
    }

    const winningSide = getWinningSide(
      market.direction,
      market.target_price,
      market.resolution_price,
    );

    if (entry.position.side !== winningSide) {
      break;
    }

    streak += 1;
  }

  return streak;
}

function computeResolvedPredictionPnl(
  positions: PositionRecord[],
  marketsById: Map<string, MarketRecord>,
) {
  let pnl = 0;
  let wins = 0;
  let resolved = 0;

  for (const position of positions) {
    const market = marketsById.get(position.market_id);

    if (!market || market.status !== "resolved" || !market.resolution_price) {
      continue;
    }

    resolved += 1;
    const totalPool = parseNumeric(market.yes_pool) + parseNumeric(market.no_pool);
    const winningSide = getWinningSide(
      market.direction,
      market.target_price,
      market.resolution_price,
    );
    const winningPool =
      winningSide === "yes"
        ? parseNumeric(market.yes_pool)
        : parseNumeric(market.no_pool);
    const payout = computePayoutAmount(
      position.stake_amount,
      position.side,
      winningSide,
      winningPool,
      totalPool,
    );

    pnl += payout - parseNumeric(position.stake_amount);

    if (payout > 0) {
      wins += 1;
    }
  }

  return {
    pnl,
    resolved,
    winRate: resolved > 0 ? (wins / resolved) * 100 : 0,
  };
}

export async function getHumanProfileData(userId: string) {
  const supabase = createSupabaseServerClient();
  const user = await getArenaUserById(userId);

  if (!user) {
    return null;
  }

  const [
    positionsResult,
    badgesResult,
    challengeEntriesResult,
    followerCountResult,
    recentTradesRaw,
  ] = await Promise.all([
    supabase
      .from("positions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("badges")
      .select("*")
      .eq("user_id", user.id)
      .order("earned_at", { ascending: false }),
    supabase
      .from("challenge_entries")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("copy_relations")
      .select("*")
      .eq("leader_id", user.id)
      .eq("leader_type", "human"),
    getTradeHistory(user.wallet_address).catch(() => []),
  ]);

  if (positionsResult.error) {
    throw new Error(positionsResult.error.message);
  }

  if (badgesResult.error) {
    throw new Error(badgesResult.error.message);
  }

  if (challengeEntriesResult.error) {
    throw new Error(challengeEntriesResult.error.message);
  }

  if (followerCountResult.error) {
    throw new Error(followerCountResult.error.message);
  }

  const positions = (positionsResult.data ?? []) as PositionRecord[];
  const marketIds = [...new Set(positions.map((position) => position.market_id))];
  const marketsResult = await supabase
    .from("markets")
    .select("*")
    .in("id", marketIds.length > 0 ? marketIds : ["00000000-0000-0000-0000-000000000000"]);

  if (marketsResult.error && marketIds.length > 0) {
    throw new Error(marketsResult.error.message);
  }

  const markets = (marketsResult.data ?? []) as MarketRecord[];
  const marketsById = new Map(markets.map((market) => [market.id, market]));
  const activePositions = positions
    .map((position) => ({
      market: marketsById.get(position.market_id),
      position,
    }))
    .filter(
      (entry): entry is ActivePredictionPosition =>
        Boolean(entry.market && entry.market.status === "open"),
    );
  const resolvedStats = computeResolvedPredictionPnl(positions, marketsById);
  const latestChallengeEntry =
    ((challengeEntriesResult.data ?? []) as ChallengeEntryRecord[])[0] ?? null;
  const recentTrades = recentTradesRaw
    .map((trade, index) => normalizePacificaTrade(trade, index))
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, 12);
  const tradeWinRate =
    recentTrades.length > 0
      ? (recentTrades.filter((trade) => trade.pnl > 0).length / recentTrades.length) *
        100
      : 0;

  return {
    activePositions,
    badges: (badgesResult.data ?? []) as BadgeRecord[],
    challengeEntries: (challengeEntriesResult.data ?? []) as ChallengeEntryRecord[],
    followerCount: (followerCountResult.data ?? []).length,
    recentTrades,
    stats: {
      activePositions: activePositions.length,
      predictionStreak: computePredictionStreak(positions, marketsById),
      sharpe: latestChallengeEntry ? parseNumeric(latestChallengeEntry.sharpe_score) : 0,
      totalPnl:
        resolvedStats.pnl +
        (latestChallengeEntry ? parseNumeric(latestChallengeEntry.pnl) : 0),
      winRate: recentTrades.length > 0 ? tradeWinRate : resolvedStats.winRate,
    },
    user,
  } satisfies HumanProfileData;
}

export async function getAgentProfileData(agentId: string) {
  if (!UUID_PATTERN.test(agentId)) {
    return {
      agent: null,
    } satisfies AgentProfileData;
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agents")
    .select("*")
    .eq("id", agentId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return {
    agent: (data ?? null) as AgentRecord | null,
  } satisfies AgentProfileData;
}

export async function getPortfolioData(input: {
  privyId: string;
  walletAddress: string;
}) {
  const user = (await getArenaUserByPrivyId(input.privyId)) ??
    (await upsertArenaUser(input.privyId, input.walletAddress));

  const profile = await getHumanProfileData(user.id);
  const challengeLeaderboard = await getChallengeLeaderboard();

  const pnlSeries = (profile?.challengeEntries ?? [])
    .slice()
    .reverse()
    .map((entry, index) => ({
      label: `Week ${index + 1}`,
      value: parseNumeric(entry.pnl),
    }));
  const activeChallengeEntry =
    challengeLeaderboard.rows.find((row) => row.entry.user_id === user.id) ?? null;

  return {
    activeChallenge: activeChallengeEntry
      ? {
          entry: activeChallengeEntry.entry,
        }
      : null,
    portfolioSeries:
      pnlSeries.length > 0
        ? pnlSeries
        : profile?.activePositions.map((entry) => ({
            label: formatDateTime(entry.position.created_at),
            value: parseNumeric(entry.position.stake_amount),
          })) ?? [],
    profile,
    user,
  };
}

export async function getHumanLeaderboardBase() {
  const supabase = createSupabaseServerClient();
  const [usersResult, positionsResult, marketsResult, challengeEntriesResult, followerRelationsResult] =
    await Promise.all([
      supabase.from("users").select("*"),
      supabase.from("positions").select("*"),
      supabase.from("markets").select("*"),
      supabase.from("challenge_entries").select("*"),
      supabase.from("copy_relations").select("*").eq("leader_type", "human"),
    ]);

  if (usersResult.error) {
    throw new Error(usersResult.error.message);
  }

  if (positionsResult.error) {
    throw new Error(positionsResult.error.message);
  }

  if (marketsResult.error) {
    throw new Error(marketsResult.error.message);
  }

  if (challengeEntriesResult.error) {
    throw new Error(challengeEntriesResult.error.message);
  }

  if (followerRelationsResult.error) {
    throw new Error(followerRelationsResult.error.message);
  }

  const users = (usersResult.data ?? []) as ArenaUserRecord[];
  const positions = (positionsResult.data ?? []) as PositionRecord[];
  const markets = (marketsResult.data ?? []) as MarketRecord[];
  const challengeEntries = (challengeEntriesResult.data ?? []) as ChallengeEntryRecord[];
  const followerRelations = (followerRelationsResult.data ?? []) as CopyRelationRecord[];
  const marketsById = new Map(markets.map((market) => [market.id, market]));
  const followerCounts = new Map<string, number>();

  for (const relation of followerRelations) {
    followerCounts.set(
      relation.leader_id,
      (followerCounts.get(relation.leader_id) ?? 0) + 1,
    );
  }

  return users.map((user) => {
    const userPositions = positions.filter((position) => position.user_id === user.id);
    const resolvedStats = computeResolvedPredictionPnl(userPositions, marketsById);
    const latestChallenge =
      challengeEntries
        .filter((entry) => entry.user_id === user.id)
        .sort(
          (left, right) =>
            new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
        )[0] ?? null;

    return {
      followerCount: followerCounts.get(user.id) ?? 0,
      name: user.username ?? user.wallet_address.slice(0, 10),
      pnl:
        resolvedStats.pnl +
        (latestChallenge ? parseNumeric(latestChallenge.pnl) : 0),
      sharpe: latestChallenge ? parseNumeric(latestChallenge.sharpe_score) : 0,
      user,
      winRate: resolvedStats.winRate,
    };
  });
}
