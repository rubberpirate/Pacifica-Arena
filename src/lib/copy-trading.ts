import { v4 as uuidv4 } from "uuid";
import { checkBuilderApproval } from "@/lib/builder";
import {
  getArenaUserByPrivyId,
  getArenaUsersByIds,
  isMissingSchemaError,
  upsertArenaUser,
  type ArenaUserRecord,
} from "@/lib/arena-users";
import { parseNumeric, toDbNumeric } from "@/lib/market-utils";
import {
  createPacificaMarketOrder,
  getAccountInfo,
  getTradeHistory,
  PACIFICA_TESTNET_API_URL,
  type PacificaMarketOrderSide,
} from "@/lib/pacifica";
import { normalizePacificaTrade } from "@/lib/scoring";
import { signPacificaPayload } from "@/lib/sign";
import { createSupabaseServerClient } from "@/lib/supabase";
import type { Database } from "@/types/database";

type CopyRelationRecord = Database["public"]["Tables"]["copy_relations"]["Row"];
type CopyTradeCredentialRecord =
  Database["public"]["Tables"]["copy_trade_credentials"]["Row"];
type CopiedTradeRecord = Database["public"]["Tables"]["copied_trades"]["Row"];

export type FollowedTraderRow = {
  leader: ArenaUserRecord | null;
  relation: CopyRelationRecord;
};

export type CopyTradeExecutionResult = {
  copiedTradeId?: string;
  followerId: string;
  leaderId: string;
  sourceTradeId: string;
  status: "executed" | "failed" | "skipped";
  symbol: string;
  message: string;
};

function getCopyTradingBaseUrl() {
  return process.env.PACIFICA_API_URL ?? PACIFICA_TESTNET_API_URL;
}

export function getCopyTradingBuilderCode() {
  const explicit = process.env.PACIFICA_COPY_BUILDER_CODE?.trim();

  if (explicit) {
    return explicit;
  }

  const configured = process.env.NEXT_PUBLIC_BUILDER_CODE?.trim();

  if (configured && configured !== "ARENA01") {
    return configured;
  }

  return getCopyTradingBaseUrl().includes("test-api") ? "Pacifica" : null;
}

function extractAccountEquity(accountInfo: Record<string, unknown>) {
  const directFields = [
    "equity",
    "account_value",
    "total_equity",
    "balance",
    "available_balance",
    "collateral",
  ];

  for (const field of directFields) {
    const rawValue = accountInfo[field];
    const parsedValue =
      typeof rawValue === "string" || typeof rawValue === "number"
        ? parseNumeric(rawValue, Number.NaN)
        : Number.NaN;

    if (Number.isFinite(parsedValue)) {
      return parsedValue;
    }
  }

  return Number.NaN;
}

function normalizeOrderSide(side: string): PacificaMarketOrderSide | null {
  const normalized = side.trim().toLowerCase();

  if (normalized === "bid" || normalized === "buy" || normalized === "long") {
    return "bid";
  }

  if (normalized === "ask" || normalized === "sell" || normalized === "short") {
    return "ask";
  }

  return null;
}

async function getCopyTradeCredentialForUser(userId: string) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("copy_trade_credentials")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaError(error.message)) {
      return null;
    }

    throw new Error(error.message);
  }

  return (data ?? null) as CopyTradeCredentialRecord | null;
}

export async function saveCopyTradeCredential(input: {
  agentWallet?: string | null;
  allocationRatio?: number;
  isEnabled?: boolean;
  pacificaAccount: string;
  privateKey: string;
  privyId: string;
  slippagePercent?: number;
  walletAddress: string;
}) {
  const user = await upsertArenaUser(input.privyId, input.walletAddress);
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("copy_trade_credentials")
    .upsert(
      {
        agent_wallet: input.agentWallet ?? null,
        allocation_ratio: toDbNumeric(input.allocationRatio ?? 1, 4),
        is_enabled: input.isEnabled ?? true,
        pacifica_account: input.pacificaAccount,
        private_key: input.privateKey,
        slippage_percent: toDbNumeric(input.slippagePercent ?? 0.5, 4),
        updated_at: new Date().toISOString(),
        user_id: user.id,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as CopyTradeCredentialRecord;
}

export async function followTrader(input: {
  leaderId: string;
  privyId: string;
  walletAddress: string;
}) {
  const supabase = createSupabaseServerClient();
  const follower = await upsertArenaUser(input.privyId, input.walletAddress);

  if (follower.id === input.leaderId) {
    throw new Error("You cannot follow your own profile.");
  }

  const { data, error } = await supabase
    .from("copy_relations")
    .upsert(
      {
        follower_id: follower.id,
        leader_id: input.leaderId,
        leader_type: "human",
      },
      { onConflict: "follower_id,leader_id,leader_type" },
    )
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as CopyRelationRecord;
}

export async function getFollowState(input: {
  leaderId: string;
  privyId: string;
}) {
  const supabase = createSupabaseServerClient();
  const follower = await getArenaUserByPrivyId(input.privyId);

  if (!follower) {
    return false;
  }

  const { data, error } = await supabase
    .from("copy_relations")
    .select("id")
    .eq("follower_id", follower.id)
    .eq("leader_id", input.leaderId)
    .eq("leader_type", "human")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

export async function listFollowedTraders(privyId: string) {
  const supabase = createSupabaseServerClient();
  const user = await getArenaUserByPrivyId(privyId);

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("copy_relations")
    .select("*")
    .eq("follower_id", user.id)
    .eq("leader_type", "human")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const relations = (data ?? []) as CopyRelationRecord[];
  const leaders = await getArenaUsersByIds(relations.map((relation) => relation.leader_id));
  const leaderMap = new Map(leaders.map((leader) => [leader.id, leader]));

  return relations.map((relation) => ({
    leader: leaderMap.get(relation.leader_id) ?? null,
    relation,
  })) as FollowedTraderRow[];
}

async function createCopiedTradeRecord(payload: {
  builderCode: string | null;
  follower: ArenaUserRecord;
  followerAccount: string;
  followerAmount: number;
  leader: ArenaUserRecord;
  leaderAmount: number;
  side: string;
  sourceAccount: string;
  sourceTradeId: string;
  symbol: string;
}) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("copied_trades")
    .insert({
      builder_code: payload.builderCode,
      follower_account: payload.followerAccount,
      follower_amount: toDbNumeric(payload.followerAmount),
      follower_id: payload.follower.id,
      leader_amount: toDbNumeric(payload.leaderAmount),
      leader_id: payload.leader.id,
      side: payload.side,
      source_account: payload.sourceAccount,
      source_trade_id: payload.sourceTradeId,
      status: "pending",
      symbol: payload.symbol,
    })
    .select("*")
    .single();

  if (error) {
    if (error.message.includes("duplicate key")) {
      return null;
    }

    throw new Error(error.message);
  }

  return data as CopiedTradeRecord;
}

async function updateCopiedTradeRecord(
  copiedTradeId: string,
  update: Database["public"]["Tables"]["copied_trades"]["Update"],
) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("copied_trades")
    .update(update)
    .eq("id", copiedTradeId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function runCopyTradingCycle() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("copy_relations")
    .select("*")
    .eq("leader_type", "human");

  if (error) {
    throw new Error(error.message);
  }

  const relations = (data ?? []) as CopyRelationRecord[];

  if (relations.length === 0) {
    return [] as CopyTradeExecutionResult[];
  }

  const users = await getArenaUsersByIds(
    relations.flatMap((relation) => [relation.follower_id, relation.leader_id]),
  );
  const userMap = new Map(users.map((user) => [user.id, user]));
  const builderCode = getCopyTradingBuilderCode();
  const results: CopyTradeExecutionResult[] = [];

  for (const relation of relations) {
    const leader = userMap.get(relation.leader_id);
    const follower = userMap.get(relation.follower_id);

    if (!leader || !follower) {
      continue;
    }

    const credential = await getCopyTradeCredentialForUser(follower.id);

    if (!credential || !credential.is_enabled) {
      results.push({
        followerId: follower.id,
        leaderId: leader.id,
        message: "Follower has not configured a copy-trade signer.",
        sourceTradeId: "none",
        status: "skipped",
        symbol: "N/A",
      });
      continue;
    }

    const leaderTrades = await getTradeHistory(leader.wallet_address);
    const normalizedTrades = leaderTrades
      .map((trade, index) => normalizePacificaTrade(trade, index))
      .sort((left, right) => right.timestamp - left.timestamp)
      .slice(0, 12);

    if (normalizedTrades.length === 0) {
      continue;
    }

    let leaderEquity = Number.NaN;
    let followerEquity = Number.NaN;

    try {
      const [leaderAccount, followerAccount] = await Promise.all([
        getAccountInfo(leader.wallet_address, { baseUrl: getCopyTradingBaseUrl() }),
        getAccountInfo(credential.pacifica_account, {
          baseUrl: getCopyTradingBaseUrl(),
        }),
      ]);
      leaderEquity = extractAccountEquity(leaderAccount);
      followerEquity = extractAccountEquity(followerAccount);
    } catch {
      leaderEquity = Number.NaN;
      followerEquity = Number.NaN;
    }

    for (const trade of normalizedTrades) {
      const side = normalizeOrderSide(trade.side);

      if (!side || trade.amount <= 0) {
        continue;
      }

      const ratio =
        Number.isFinite(leaderEquity) &&
        leaderEquity > 0 &&
        Number.isFinite(followerEquity) &&
        followerEquity > 0
          ? (followerEquity / leaderEquity) *
            parseNumeric(credential.allocation_ratio, 1)
          : parseNumeric(credential.allocation_ratio, 1);
      const followerAmount = Math.max(trade.amount * ratio, 0);

      if (!Number.isFinite(followerAmount) || followerAmount <= 0) {
        continue;
      }

      const copiedTrade = await createCopiedTradeRecord({
        builderCode,
        follower,
        followerAccount: credential.pacifica_account,
        followerAmount,
        leader,
        leaderAmount: trade.amount,
        side,
        sourceAccount: leader.wallet_address,
        sourceTradeId: trade.id,
        symbol: trade.symbol,
      });

      if (!copiedTrade) {
        continue;
      }

      try {
        if (builderCode) {
          const approvals = await checkBuilderApproval(credential.pacifica_account, {
            baseUrl: getCopyTradingBaseUrl(),
          });
          const hasBuilderApproval = approvals.some(
            (approval) => approval.builder_code === builderCode,
          );

          if (!hasBuilderApproval) {
            throw new Error(
              `Follower has not approved builder code ${builderCode}.`,
            );
          }
        }

        const signedPayload = signPacificaPayload(
          {
            expiry_window: 30_000,
            type: "create_market_order",
            data: {
              amount: followerAmount.toFixed(8),
              client_order_id: uuidv4(),
              reduce_only: false,
              side,
              slippage_percent: parseNumeric(
                credential.slippage_percent,
                0.5,
              ).toFixed(4),
              symbol: trade.symbol,
              ...(builderCode ? { builder_code: builderCode } : {}),
            },
          },
          {
            account: credential.pacifica_account,
            agentWallet: credential.agent_wallet,
            privateKey: credential.private_key,
          },
        );
        const response = await createPacificaMarketOrder(signedPayload, {
          baseUrl: getCopyTradingBaseUrl(),
        });

        await updateCopiedTradeRecord(copiedTrade.id, {
          pacifica_response: response as Database["public"]["Tables"]["copied_trades"]["Update"]["pacifica_response"],
          status: "executed",
        });

        results.push({
          copiedTradeId: copiedTrade.id,
          followerId: follower.id,
          leaderId: leader.id,
          message: "Follower market order submitted to Pacifica.",
          sourceTradeId: trade.id,
          status: "executed",
          symbol: trade.symbol,
        });
      } catch (copyError) {
        await updateCopiedTradeRecord(copiedTrade.id, {
          error_message:
            copyError instanceof Error
              ? copyError.message
              : "Copy-trade execution failed.",
          status: "failed",
        });

        results.push({
          copiedTradeId: copiedTrade.id,
          followerId: follower.id,
          leaderId: leader.id,
          message:
            copyError instanceof Error
              ? copyError.message
              : "Copy-trade execution failed.",
          sourceTradeId: trade.id,
          status: "failed",
          symbol: trade.symbol,
        });
      }
    }
  }

  return results;
}

export async function getCopyTradingSnapshot(privyId: string) {
  const user = await getArenaUserByPrivyId(privyId);

  if (!user) {
    return {
      copiedTrades: [] as CopiedTradeRecord[],
      credential: null as CopyTradeCredentialRecord | null,
      following: [] as FollowedTraderRow[],
      user: null as ArenaUserRecord | null,
    };
  }

  const [credential, following] = await Promise.all([
    getCopyTradeCredentialForUser(user.id),
    listFollowedTraders(privyId),
  ]);
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("copied_trades")
    .select("*")
    .eq("follower_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    if (isMissingSchemaError(error.message)) {
      return {
        copiedTrades: [] as CopiedTradeRecord[],
        credential,
        following,
        user,
      };
    }

    throw new Error(error.message);
  }

  return {
    copiedTrades: (data ?? []) as CopiedTradeRecord[],
    credential,
    following,
    user,
  };
}
