import { getTradeHistory, type PacificaTrade } from "@/lib/pacifica";
import { getCanonicalChallenges } from "@/lib/challenges";
import { parseNumeric, toDbNumeric } from "@/lib/market-utils";
import { createSupabaseServerClient } from "@/lib/supabase";
import type { Database } from "@/types/database";

const DAY_MS = 1000 * 60 * 60 * 24;

export type NormalizedPacificaTrade = {
  amount: number;
  id: string;
  notional: number;
  pnl: number;
  side: "bid" | "ask" | "unknown";
  symbol: string;
  timestamp: number;
};

export type SharpeResult = {
  periodsPerYear: number;
  pnl: number;
  returns: number[];
  sharpe: number;
  tradeCount: number;
  trades: NormalizedPacificaTrade[];
  winRate: number;
};

type ChallengeRecord = Database["public"]["Tables"]["challenges"]["Row"];
type ChallengeEntryRecord = Database["public"]["Tables"]["challenge_entries"]["Row"];

function readUnknownField(
  input: Record<string, unknown>,
  keys: string[],
): unknown {
  for (const key of keys) {
    if (key in input) {
      return input[key];
    }
  }

  return undefined;
}

function readNumberField(input: Record<string, unknown>, keys: string[]) {
  const rawValue = readUnknownField(input, keys);
  return parseNumeric(
    typeof rawValue === "string" || typeof rawValue === "number"
      ? rawValue
      : undefined,
    Number.NaN,
  );
}

function readStringField(input: Record<string, unknown>, keys: string[]) {
  const rawValue = readUnknownField(input, keys);

  if (typeof rawValue === "string") {
    return rawValue;
  }

  if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
    return String(rawValue);
  }

  return "";
}

function extractTimestamp(input: Record<string, unknown>) {
  const rawValue = readUnknownField(input, [
    "timestamp",
    "created_at",
    "time",
    "filled_at",
    "ct",
    "t",
  ]);

  if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
    return rawValue;
  }

  if (typeof rawValue === "string") {
    const asNumber = Number.parseInt(rawValue, 10);

    if (Number.isFinite(asNumber)) {
      return asNumber;
    }

    const asDate = Date.parse(rawValue);

    if (Number.isFinite(asDate)) {
      return asDate;
    }
  }

  return Date.now();
}

function normalizeTradeSide(rawSide: string) {
  const normalizedSide = rawSide.trim().toLowerCase();

  if (
    normalizedSide === "bid" ||
    normalizedSide === "buy" ||
    normalizedSide === "long"
  ) {
    return "bid";
  }

  if (
    normalizedSide === "ask" ||
    normalizedSide === "sell" ||
    normalizedSide === "short"
  ) {
    return "ask";
  }

  return "unknown";
}

export function normalizePacificaTrade(
  trade: PacificaTrade,
  index = 0,
): NormalizedPacificaTrade {
  const record = trade as Record<string, unknown>;
  const timestamp = extractTimestamp(record);
  const symbol = readStringField(record, ["symbol", "market", "s"]) || "UNKNOWN";
  const amount = readNumberField(record, [
    "amount",
    "size",
    "qty",
    "quantity",
    "filled_amount",
    "filled_size",
    "a",
  ]);
  const price = readNumberField(record, [
    "price",
    "filled_price",
    "average_price",
    "avg_price",
    "execution_price",
    "mark_price",
    "p",
  ]);
  const explicitNotional = readNumberField(record, [
    "notional",
    "trade_value",
    "quote_qty",
    "filled_value",
    "usd_value",
    "value",
  ]);
  const fees = readNumberField(record, ["fee", "fees", "trading_fee", "f"]);
  const grossPnl = readNumberField(record, [
    "realized_pnl",
    "pnl",
    "closed_pnl",
    "net_pnl",
    "profit_loss",
    "rpnl",
    "r",
  ]);
  const notional = Number.isFinite(explicitNotional)
    ? explicitNotional
    : Number.isFinite(price) && Number.isFinite(amount)
      ? Math.abs(price * amount)
      : Math.max(Math.abs(amount), 1);
  const pnl = (Number.isFinite(grossPnl) ? grossPnl : 0) - (Number.isFinite(fees) ? fees : 0);
  const side = normalizeTradeSide(
    readStringField(record, ["side", "direction", "d"]),
  );
  const tradeId =
    readStringField(record, [
      "id",
      "trade_id",
      "execution_id",
      "order_id",
      "client_order_id",
      "i",
    ]) || `${symbol}-${timestamp}-${index}`;

  return {
    amount: Number.isFinite(amount) ? Math.abs(amount) : 0,
    id: tradeId,
    notional: Number.isFinite(notional) ? Math.abs(notional) : 1,
    pnl,
    side,
    symbol,
    timestamp,
  };
}

function mean(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function standardDeviation(values: number[]) {
  if (values.length <= 1) {
    return 0;
  }

  const average = mean(values);
  const variance =
    values.reduce((total, value) => total + (value - average) ** 2, 0) /
    values.length;

  return Math.sqrt(variance);
}

export async function calculateSharpe(
  account: string,
  startTime: string | Date,
  endTime: string | Date,
  builderCode?: string,
): Promise<SharpeResult> {
  const startMs = new Date(startTime).getTime();
  const endMs = new Date(endTime).getTime();
  const trades = await getTradeHistory(account, builderCode);
  const normalizedTrades = trades
    .map((trade, index) => normalizePacificaTrade(trade, index))
    .filter((trade) => trade.timestamp >= startMs && trade.timestamp <= endMs)
    .sort((left, right) => left.timestamp - right.timestamp);
  const returns = normalizedTrades.map((trade) => trade.pnl / Math.max(trade.notional, 1));
  const averageReturn = mean(returns);
  const volatility = standardDeviation(returns);
  const daySpan = Math.max((endMs - startMs) / DAY_MS, 1);
  const periodsPerYear = Math.max((returns.length / daySpan) * 252, 1);
  const sharpe =
    volatility > 0
      ? (averageReturn / volatility) * Math.sqrt(252 / periodsPerYear)
      : 0;
  const pnl = normalizedTrades.reduce((total, trade) => total + trade.pnl, 0);
  const winners = normalizedTrades.filter((trade) => trade.pnl > 0).length;

  return {
    periodsPerYear,
    pnl,
    returns,
    sharpe,
    tradeCount: normalizedTrades.length,
    trades: normalizedTrades,
    winRate:
      normalizedTrades.length > 0 ? (winners / normalizedTrades.length) * 100 : 0,
  };
}

async function recalculateChallengeRanks(challengeId: string) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("challenge_entries")
    .select("*")
    .eq("challenge_id", challengeId)
    .order("sharpe_score", { ascending: false })
    .order("pnl", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const updates = ((data ?? []) as ChallengeEntryRecord[]).map((entry, index) =>
    supabase
      .from("challenge_entries")
      .update({ rank: index + 1 })
      .eq("id", entry.id),
  );

  await Promise.all(updates);
}

export async function runChallengeScoring(builderCode?: string) {
  const supabase = createSupabaseServerClient();
  const { data: challengesData, error: challengesError } = await supabase
    .from("challenges")
    .select("*")
    .eq("status", "active");

  if (challengesError) {
    throw new Error(challengesError.message);
  }

  const challenges = getCanonicalChallenges((challengesData ?? []) as ChallengeRecord[]);
  const results: Array<{
    challengeId: string;
    scoredEntries: number;
    title: string;
  }> = [];

  for (const challenge of challenges) {
    const { data: entriesData, error: entriesError } = await supabase
      .from("challenge_entries")
      .select("*")
      .eq("challenge_id", challenge.id);

    if (entriesError) {
      throw new Error(entriesError.message);
    }

    const entries = (entriesData ?? []) as ChallengeEntryRecord[];

    for (const entry of entries) {
      const score = await calculateSharpe(
        entry.wallet_address,
        challenge.start_time,
        challenge.end_time,
        builderCode,
      );

      const { error: updateError } = await supabase
        .from("challenge_entries")
        .update({
          pnl: toDbNumeric(score.pnl),
          sharpe_score: toDbNumeric(score.sharpe, 6),
        })
        .eq("id", entry.id);

      if (updateError) {
        throw new Error(updateError.message);
      }
    }

    await recalculateChallengeRanks(challenge.id);
    results.push({
      challengeId: challenge.id,
      scoredEntries: entries.length,
      title: challenge.title,
    });
  }

  return results;
}
