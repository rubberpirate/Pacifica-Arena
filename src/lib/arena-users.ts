import { createSupabaseServerClient } from "@/lib/supabase";
import type { Database } from "@/types/database";

export type ArenaUserRecord = Database["public"]["Tables"]["users"]["Row"];

const USERS_TABLE = "users";

export function isMissingSchemaError(message: string) {
  return (
    message.includes("schema cache") ||
    message.includes("Could not find the") ||
    (message.includes("column") && message.includes("does not exist")) ||
    (message.includes("relation") && message.includes("does not exist"))
  );
}

export async function upsertArenaUser(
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

  return data as ArenaUserRecord;
}

export async function getArenaUserById(userId: string) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(USERS_TABLE)
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? null) as ArenaUserRecord | null;
}

export async function getArenaUserByPrivyId(privyId: string) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(USERS_TABLE)
    .select("*")
    .eq("privy_id", privyId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? null) as ArenaUserRecord | null;
}

export async function getArenaUserByWalletAddress(walletAddress: string) {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(USERS_TABLE)
    .select("*")
    .eq("wallet_address", walletAddress)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? null) as ArenaUserRecord | null;
}

export async function getArenaUsersByIds(userIds: string[]) {
  if (userIds.length === 0) {
    return [];
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from(USERS_TABLE)
    .select("*")
    .in("id", [...new Set(userIds)]);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as ArenaUserRecord[];
}
