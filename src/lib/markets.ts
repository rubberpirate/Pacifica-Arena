import { checkBuilderApproval } from "@/lib/builder";
import {
  getMarkPrice,
  getMarkPrices,
  PACIFICA_TESTNET_API_URL,
  type PacificaMarkPrice,
} from "@/lib/pacifica";
import { createSupabaseServerClient } from "@/lib/supabase";
import type { Database, PositionSide } from "@/types/database";
import {
  computePayoutAmount,
  DEFAULT_CREATION_FEE,
  DEFAULT_STAKE_MINIMUM,
  formatCountdown,
  getMarketFilterStatus,
  getPlaceholderAgentSplit,
  getPoolSplit,
  getWinningSide,
  normalizeAssetSymbol,
  parseNumeric,
  toDbNumeric,
  type MarketStatusFilter,
} from "@/lib/market-utils";

export type ArenaUser = Database["public"]["Tables"]["users"]["Row"];
export type MarketRecord = Database["public"]["Tables"]["markets"]["Row"];
export type PositionRecord = Database["public"]["Tables"]["positions"]["Row"];

export type MarketListEntry = {
  agentNoPercentage: number;
  agentYesPercentage: number;
  aiConfidenceScore: number;
  countdown: string;
  creationFee: number;
  creator: ArenaUser | null;
  market: MarketRecord;
  statusFilter: MarketStatusFilter;
  stakeMinimum: number;
  totalPool: number;
  yesPercentage: number;
  noPercentage: number;
};

export type MarketPositionEntry = {
  displayPayoutAmount: number;
  isWinner: boolean | null;
  position: PositionRecord;
  user: ArenaUser | null;
};

export type MarketDetailEntry = MarketListEntry & {
  currentPrice: PacificaMarkPrice | null;
  positions: MarketPositionEntry[];
  winningSide: PositionSide | null;
};

export type CreateMarketInput = {
  asset: string;
  deadline: string;
  description?: string;
  direction: MarketRecord["direction"];
  privyId: string;
  stakeMinimum: number;
  targetPrice: number;
  title: string;
  walletAddress: string;
};

export type CreatePositionInput = {
  amount: number;
  marketId: string;
  privyId: string;
  side: PositionRecord["side"];
  walletAddress: string;
};

type MarketInsertFallback = Omit<
  Database["public"]["Tables"]["markets"]["Insert"],
  "creation_fee" | "stake_minimum"
>;

type PositionInsertFallback = Omit<
  Database["public"]["Tables"]["positions"]["Insert"],
  "payout_amount"
>;

const MARKETS_TABLE = "markets";
const POSITIONS_TABLE = "positions";
const USERS_TABLE = "users";

function getConfiguredPacificaBaseUrl() {
  return process.env.PACIFICA_API_URL ?? PACIFICA_TESTNET_API_URL;
}

export function getConfiguredBuilderCode() {
  const configured = process.env.NEXT_PUBLIC_BUILDER_CODE?.trim();

  if (configured && configured !== "ARENA01") {
    return configured;
  }

  return null;
}

function isMissingColumnError(message: string) {
  return (
    message.includes("schema cache") ||
    message.includes("Could not find the") ||
    message.includes("column") && message.includes("does not exist")
  );
}

function getCreatorMap(users: ArenaUser[]) {
  return new Map(users.map((user) => [user.id, user]));
}

function decorateMarket(
  market: MarketRecord,
  creator: ArenaUser | null,
): MarketListEntry {
  const { noPercentage, total, yesPercentage } = getPoolSplit(
    market.yes_pool,
    market.no_pool,
  );
  const { noPercentage: agentNoPercentage, yesPercentage: agentYesPercentage } =
    getPlaceholderAgentSplit(market.id, yesPercentage);
  const stakeMinimum = parseNumeric(
    market.stake_minimum,
    DEFAULT_STAKE_MINIMUM,
  );
  const creationFee = parseNumeric(market.creation_fee, DEFAULT_CREATION_FEE);

  return {
    agentNoPercentage,
    agentYesPercentage,
    aiConfidenceScore: 0,
    countdown: formatCountdown(market.deadline),
    creationFee,
    creator,
    market,
    noPercentage,
    stakeMinimum,
    statusFilter: getMarketFilterStatus(market.status, market.deadline),
    totalPool: total,
    yesPercentage,
  };
}

async function getUsersByIds(userIds: string[]) {
  if (userIds.length === 0) {
    return [];
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(USERS_TABLE)
    .select("*")
    .in("id", userIds);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as ArenaUser[];
}

export async function listPredictionMarkets() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(MARKETS_TABLE)
    .select("*")
    .order("deadline", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const markets = (data ?? []) as MarketRecord[];
  const creators = await getUsersByIds(
    [...new Set(markets.map((market) => market.creator_id))],
  );
  const creatorMap = getCreatorMap(creators);

  return markets.map((market) =>
    decorateMarket(market, creatorMap.get(market.creator_id) ?? null),
  );
}

export async function getPredictionMarketDetail(id: string) {
  const supabase = createSupabaseServerClient();
  const { data: marketData, error: marketError } = await supabase
    .from(MARKETS_TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (marketError) {
    throw new Error(marketError.message);
  }

  if (!marketData) {
    return null;
  }

  const market = marketData as MarketRecord;
  const [creator, positionsResult, currentPrice] = await Promise.all([
    getUsersByIds([market.creator_id]).then((users) => users[0] ?? null),
    supabase
      .from(POSITIONS_TABLE)
      .select("*")
      .eq("market_id", id)
      .order("created_at", { ascending: false }),
    getMarkPrice(market.asset, {
      baseUrl: getConfiguredPacificaBaseUrl(),
    }).catch(() => null),
  ]);

  if (positionsResult.error) {
    throw new Error(positionsResult.error.message);
  }

  const positions = (positionsResult.data ?? []) as PositionRecord[];
  const positionUsers = await getUsersByIds(
    [...new Set(positions.map((position) => position.user_id))],
  );
  const userMap = getCreatorMap(positionUsers);
  const listEntry = decorateMarket(market, creator);
  const winningSide =
    market.status === "resolved" && market.resolution_price
      ? getWinningSide(
          market.direction,
          market.target_price,
          market.resolution_price,
        )
      : null;
  const winningPool =
    winningSide === "yes"
      ? parseNumeric(market.yes_pool)
      : parseNumeric(market.no_pool);
  const totalPool = parseNumeric(market.yes_pool) + parseNumeric(market.no_pool);

  return {
    ...listEntry,
    currentPrice,
    positions: positions.map((position) => {
      const payoutAmount =
        winningSide === null
          ? parseNumeric(position.payout_amount)
          : parseNumeric(
              position.payout_amount,
              computePayoutAmount(
                position.stake_amount,
                position.side,
                winningSide,
                winningPool,
                totalPool,
              ),
            );

      return {
        displayPayoutAmount: payoutAmount,
        isWinner: winningSide ? position.side === winningSide : null,
        position,
        user: userMap.get(position.user_id) ?? null,
      };
    }),
    winningSide,
  } satisfies MarketDetailEntry;
}

export async function listAvailableMarketAssets() {
  try {
    const prices = await getMarkPrices({
      baseUrl: getConfiguredPacificaBaseUrl(),
    });

    return [...new Set(prices.map((price) => normalizeAssetSymbol(price.symbol)))]
      .filter(Boolean)
      .sort((left, right) => left.localeCompare(right));
  } catch {
    return ["BTC", "ETH", "SOL"];
  }
}

async function upsertArenaUser(
  privyId: string,
  walletAddress: string,
  username?: string | null,
  avatar?: string | null,
) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(USERS_TABLE)
    .upsert(
      {
        avatar: avatar ?? null,
        privy_id: privyId,
        username: username ?? null,
        wallet_address: walletAddress,
      },
      { onConflict: "privy_id" },
    )
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as ArenaUser;
}

export async function createPredictionMarket(input: CreateMarketInput) {
  const title = input.title.trim();
  const asset = normalizeAssetSymbol(input.asset);
  const deadline = new Date(input.deadline);
  const targetPrice = parseNumeric(input.targetPrice);
  const stakeMinimum = parseNumeric(input.stakeMinimum, DEFAULT_STAKE_MINIMUM);

  if (!title) {
    throw new Error("Title is required.");
  }

  if (!asset) {
    throw new Error("Asset is required.");
  }

  if (!Number.isFinite(targetPrice) || targetPrice <= 0) {
    throw new Error("Target price must be greater than zero.");
  }

  if (!Number.isFinite(stakeMinimum) || stakeMinimum <= 0) {
    throw new Error("Stake minimum must be greater than zero.");
  }

  if (Number.isNaN(deadline.getTime()) || deadline.getTime() <= Date.now()) {
    throw new Error("Deadline must be in the future.");
  }

  const creator = await upsertArenaUser(input.privyId, input.walletAddress);
  const supabase = createSupabaseServerClient();
  const basePayload = {
    asset,
    creator_id: creator.id,
    deadline: deadline.toISOString(),
    description: input.description?.trim() ?? "",
    direction: input.direction,
    no_pool: toDbNumeric(0),
    resolution_price: null,
    stake_total: toDbNumeric(0),
    status: "open",
    target_price: toDbNumeric(targetPrice),
    title,
    yes_pool: toDbNumeric(0),
  } satisfies MarketInsertFallback;
  const enhancedPayload = {
    ...basePayload,
    creation_fee: toDbNumeric(DEFAULT_CREATION_FEE),
    stake_minimum: toDbNumeric(stakeMinimum),
  } satisfies Database["public"]["Tables"]["markets"]["Insert"];

  let result = await supabase
    .from(MARKETS_TABLE)
    .insert(enhancedPayload)
    .select("*")
    .single();

  if (result.error && isMissingColumnError(result.error.message)) {
    result = await supabase
      .from(MARKETS_TABLE)
      .insert(basePayload)
      .select("*")
      .single();
  }

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data as MarketRecord;
}

export async function createPredictionPosition(input: CreatePositionInput) {
  const supabase = createSupabaseServerClient();
  const amount = parseNumeric(input.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Stake amount must be greater than zero.");
  }

  const [user, marketResult] = await Promise.all([
    upsertArenaUser(input.privyId, input.walletAddress),
    supabase
      .from(MARKETS_TABLE)
      .select("*")
      .eq("id", input.marketId)
      .maybeSingle(),
  ]);

  if (marketResult.error) {
    throw new Error(marketResult.error.message);
  }

  if (!marketResult.data) {
    throw new Error("Prediction market not found.");
  }

  const market = marketResult.data as MarketRecord;

  if (market.status !== "open") {
    throw new Error("This market is no longer open for positions.");
  }

  if (new Date(market.deadline).getTime() <= Date.now()) {
    throw new Error("This market is past its deadline.");
  }

  const stakeMinimum = parseNumeric(
    market.stake_minimum,
    DEFAULT_STAKE_MINIMUM,
  );

  if (amount < stakeMinimum) {
    throw new Error(
      `Minimum stake for this market is ${stakeMinimum.toFixed(2)}.`,
    );
  }

  const builderCode = getConfiguredBuilderCode();
  
  if (builderCode) {
    const approvals = await checkBuilderApproval(input.walletAddress, {
      baseUrl: getConfiguredPacificaBaseUrl(),
    });
    const hasBuilderApproval = approvals.some(
      (approval) => approval.builder_code === builderCode,
    );

    if (!hasBuilderApproval) {
      throw new Error(
        `Builder code ${builderCode} must be approved before staking.`,
      );
    }
  }

  const previousYesPool = parseNumeric(market.yes_pool);
  const previousNoPool = parseNumeric(market.no_pool);
  const previousStakeTotal = parseNumeric(market.stake_total);
  const nextYesPool =
    input.side === "yes" ? previousYesPool + amount : previousYesPool;
  const nextNoPool =
    input.side === "no" ? previousNoPool + amount : previousNoPool;
  const nextStakeTotal = previousStakeTotal + amount;

  const { error: marketUpdateError } = await supabase
    .from(MARKETS_TABLE)
    .update({
      no_pool: toDbNumeric(nextNoPool),
      stake_total: toDbNumeric(nextStakeTotal),
      yes_pool: toDbNumeric(nextYesPool),
    })
    .eq("id", market.id);

  if (marketUpdateError) {
    throw new Error(marketUpdateError.message);
  }

  const enhancedPositionPayload = {
    market_id: market.id,
    payout_amount: toDbNumeric(0),
    side: input.side,
    stake_amount: toDbNumeric(amount),
    user_id: user.id,
  } satisfies Database["public"]["Tables"]["positions"]["Insert"];
  const fallbackPositionPayload = {
    market_id: market.id,
    side: input.side,
    stake_amount: toDbNumeric(amount),
    user_id: user.id,
  } satisfies PositionInsertFallback;

  let positionResult = await supabase
    .from(POSITIONS_TABLE)
    .insert(enhancedPositionPayload)
    .select("*")
    .single();

  if (positionResult.error && isMissingColumnError(positionResult.error.message)) {
    positionResult = await supabase
      .from(POSITIONS_TABLE)
      .insert(fallbackPositionPayload)
      .select("*")
      .single();
  }

  if (positionResult.error) {
    await supabase
      .from(MARKETS_TABLE)
      .update({
        no_pool: toDbNumeric(previousNoPool),
        stake_total: toDbNumeric(previousStakeTotal),
        yes_pool: toDbNumeric(previousYesPool),
      })
      .eq("id", market.id);
    throw new Error(positionResult.error.message);
  }

  return {
    marketId: market.id,
    position: positionResult.data as PositionRecord,
  };
}

export async function runPredictionSettlement() {
  const supabase = createSupabaseServerClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from(MARKETS_TABLE)
    .select("*")
    .eq("status", "open")
    .lt("deadline", nowIso);

  if (error) {
    throw new Error(error.message);
  }

  const markets = (data ?? []) as MarketRecord[];

  if (markets.length === 0) {
    return [];
  }

  const prices = await getMarkPrices({
    baseUrl: getConfiguredPacificaBaseUrl(),
    symbols: [...new Set(markets.map((market) => market.asset))],
  });
  const priceMap = new Map(prices.map((price) => [price.symbol, price]));
  let canPersistPayoutAmount = true;
  const results: Array<{
    id: string;
    resolutionPrice: number;
    winningSide: PositionSide;
    winners: number;
  }> = [];

  for (const market of markets) {
    const price = priceMap.get(normalizeAssetSymbol(market.asset));

    if (!price) {
      continue;
    }

    const winningSide = getWinningSide(
      market.direction,
      market.target_price,
      price.mark_price,
    );
    const totalPool = parseNumeric(market.yes_pool) + parseNumeric(market.no_pool);
    const winningPool =
      winningSide === "yes"
        ? parseNumeric(market.yes_pool)
        : parseNumeric(market.no_pool);

    const { error: marketUpdateError } = await supabase
      .from(MARKETS_TABLE)
      .update({
        resolution_price: toDbNumeric(price.mark_price),
        status: "resolved",
      })
      .eq("id", market.id);

    if (marketUpdateError) {
      throw new Error(marketUpdateError.message);
    }

    const positionsResult = await supabase
      .from(POSITIONS_TABLE)
      .select("*")
      .eq("market_id", market.id);

    if (positionsResult.error) {
      throw new Error(positionsResult.error.message);
    }

    const positions = (positionsResult.data ?? []) as PositionRecord[];
    let winners = 0;

    for (const position of positions) {
      const payoutAmount = computePayoutAmount(
        position.stake_amount,
        position.side,
        winningSide,
        winningPool,
        totalPool,
      );

      if (position.side === winningSide) {
        winners += 1;
      }

      if (!canPersistPayoutAmount) {
        continue;
      }

      const updateResult = await supabase
        .from(POSITIONS_TABLE)
        .update({ payout_amount: toDbNumeric(payoutAmount) })
        .eq("id", position.id);

      if (updateResult.error && isMissingColumnError(updateResult.error.message)) {
        canPersistPayoutAmount = false;
        continue;
      }

      if (updateResult.error) {
        throw new Error(updateResult.error.message);
      }
    }

    results.push({
      id: market.id,
      resolutionPrice: parseNumeric(price.mark_price),
      winners,
      winningSide,
    });
  }

  return results;
}
