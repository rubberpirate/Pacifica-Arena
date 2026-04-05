import type { ChallengeTier, Database } from "@/types/database";
import { formatCountdown, parseNumeric, toDbNumeric } from "@/lib/market-utils";
import { createSupabaseServerClient } from "@/lib/supabase";
import {
  getArenaUserByWalletAddress,
  getArenaUsersByIds,
  upsertArenaUser,
  type ArenaUserRecord,
} from "@/lib/arena-users";

type ChallengeRecord = Database["public"]["Tables"]["challenges"]["Row"];
type ChallengeEntryRecord = Database["public"]["Tables"]["challenge_entries"]["Row"];

export type ChallengeLeagueCard = {
  challenge: ChallengeRecord;
  entryRequirement: string;
  isJoined: boolean;
  participantCount: number;
  timeRemaining: string;
  viewerEntry: ChallengeEntryRecord | null;
};

export type ChallengeLeaderboardRow = {
  entry: ChallengeEntryRecord;
  challenge: ChallengeRecord;
  pnl: number;
  sharpe: number;
  user: ArenaUserRecord | null;
};

const DEFAULT_WEEKLY_CHALLENGES = [
  {
    entryRequirement: "Open to any authenticated trader. Best for first-time entrants.",
    prizePool: 250,
    tier: "bronze",
    title: "Bronze Weekly Sprint",
  },
  {
    entryRequirement: "Step up with steadier sizing and cleaner risk-adjusted returns.",
    prizePool: 500,
    tier: "silver",
    title: "Silver Momentum Cup",
  },
  {
    entryRequirement: "For disciplined traders chasing strong Sharpe and positive PnL.",
    prizePool: 1000,
    tier: "gold",
    title: "Gold Risk League",
  },
  {
    entryRequirement: "Top-flight bracket for operators ready to lead the board.",
    prizePool: 2500,
    tier: "diamond",
    title: "Diamond Arena Finals",
  },
] as const satisfies Array<{
  entryRequirement: string;
  prizePool: number;
  tier: ChallengeTier;
  title: string;
}>;

function getWeekWindow(date = new Date()) {
  const start = new Date(date);
  const day = start.getUTCDay();
  const diffToMonday = (day + 6) % 7;
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - diffToMonday);

  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);

  return {
    end,
    start,
  };
}

function getChallengeStatus(
  startTime: string | Date,
  endTime: string | Date,
  now = new Date(),
) {
  const startMs = new Date(startTime).getTime();
  const endMs = new Date(endTime).getTime();
  const nowMs = now.getTime();

  if (nowMs < startMs) {
    return "upcoming" as const;
  }

  if (nowMs > endMs) {
    return "completed" as const;
  }

  return "active" as const;
}

async function syncChallengeRanks(challengeId: string) {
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

  await Promise.all(
    ((data ?? []) as ChallengeEntryRecord[]).map((entry, index) =>
      supabase
        .from("challenge_entries")
        .update({ rank: index + 1 })
        .eq("id", entry.id),
    ),
  );
}

export async function syncChallengeStatuses() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.from("challenges").select("*");

  if (error) {
    throw new Error(error.message);
  }

  for (const challenge of (data ?? []) as ChallengeRecord[]) {
    const nextStatus = getChallengeStatus(challenge.start_time, challenge.end_time);

    if (challenge.status !== nextStatus) {
      const { error: updateError } = await supabase
        .from("challenges")
        .update({ status: nextStatus })
        .eq("id", challenge.id);

      if (updateError) {
        throw new Error(updateError.message);
      }
    }
  }
}

export async function ensureWeeklyChallenges() {
  const supabase = createSupabaseServerClient();
  const { start, end } = getWeekWindow();
  const { data, error } = await supabase
    .from("challenges")
    .select("*")
    .gte("start_time", start.toISOString())
    .lt("start_time", end.toISOString());

  if (error) {
    throw new Error(error.message);
  }

  const existingChallenges = (data ?? []) as ChallengeRecord[];
  const existingTiers = new Set(existingChallenges.map((challenge) => challenge.tier));

  for (const config of DEFAULT_WEEKLY_CHALLENGES) {
    if (existingTiers.has(config.tier)) {
      continue;
    }

    const { error: insertError } = await supabase.from("challenges").insert({
      end_time: end.toISOString(),
      prize_pool: toDbNumeric(config.prizePool),
      start_time: start.toISOString(),
      status: getChallengeStatus(start, end),
      tier: config.tier,
      title: config.title,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }
  }
}

function getEntryRequirement(tier: ChallengeTier) {
  return (
    DEFAULT_WEEKLY_CHALLENGES.find((entry) => entry.tier === tier)?.entryRequirement ??
    "Arena account required."
  );
}

function sortTier(left: ChallengeTier, right: ChallengeTier) {
  const order = ["bronze", "silver", "gold", "diamond"];
  return order.indexOf(left) - order.indexOf(right);
}

export function getCanonicalChallenges(challenges: ChallengeRecord[]) {
  const byTier = new Map<ChallengeTier, ChallengeRecord>();

  for (const challenge of challenges) {
    const current = byTier.get(challenge.tier);

    if (
      !current ||
      new Date(challenge.created_at).getTime() > new Date(current.created_at).getTime()
    ) {
      byTier.set(challenge.tier, challenge);
    }
  }

  return [...byTier.values()].sort((left, right) => sortTier(left.tier, right.tier));
}

export async function listChallengeLeagues(viewerWalletAddress?: string | null) {
  await ensureWeeklyChallenges();
  await syncChallengeStatuses();

  const supabase = createSupabaseServerClient();
  const { data: challengesData, error: challengesError } = await supabase
    .from("challenges")
    .select("*")
    .in("status", ["active", "upcoming"])
    .order("start_time", { ascending: true });

  if (challengesError) {
    throw new Error(challengesError.message);
  }

  const challenges = getCanonicalChallenges((challengesData ?? []) as ChallengeRecord[]);
  const challengeIds = challenges.map((challenge) => challenge.id);

  if (challengeIds.length === 0) {
    return [] as ChallengeLeagueCard[];
  }

  const { data: entriesData, error: entriesError } = await supabase
    .from("challenge_entries")
    .select("*")
    .in("challenge_id", challengeIds);

  if (entriesError) {
    throw new Error(entriesError.message);
  }

  const entries = (entriesData ?? []) as ChallengeEntryRecord[];
  const viewerUser = viewerWalletAddress
    ? await getArenaUserByWalletAddress(viewerWalletAddress)
    : null;

  return challenges.map((challenge) => {
    const challengeEntries = entries.filter(
      (entry) => entry.challenge_id === challenge.id,
    );
    const viewerEntry =
      challengeEntries.find((entry) =>
        viewerUser ? entry.user_id === viewerUser.id : entry.wallet_address === viewerWalletAddress,
      ) ?? null;

    return {
      challenge,
      entryRequirement: getEntryRequirement(challenge.tier),
      isJoined: Boolean(viewerEntry),
      participantCount: challengeEntries.length,
      timeRemaining: formatCountdown(challenge.end_time),
      viewerEntry,
    } satisfies ChallengeLeagueCard;
  });
}

export async function joinChallenge(input: {
  avatar?: string | null;
  challengeId: string;
  privyId: string;
  username?: string | null;
  walletAddress: string;
}) {
  await ensureWeeklyChallenges();
  await syncChallengeStatuses();

  const supabase = createSupabaseServerClient();
  const user = await upsertArenaUser(
    input.privyId,
    input.walletAddress,
    input.username,
    input.avatar,
  );
  const { data: challengeData, error: challengeError } = await supabase
    .from("challenges")
    .select("*")
    .eq("id", input.challengeId)
    .maybeSingle();

  if (challengeError) {
    throw new Error(challengeError.message);
  }

  if (!challengeData) {
    throw new Error("Challenge not found.");
  }

  const challenge = challengeData as ChallengeRecord;

  if (challenge.status === "completed") {
    throw new Error("This challenge has already ended.");
  }

  const existingEntry = await supabase
    .from("challenge_entries")
    .select("*")
    .eq("challenge_id", challenge.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingEntry.error) {
    throw new Error(existingEntry.error.message);
  }

  if (existingEntry.data) {
    return existingEntry.data as ChallengeEntryRecord;
  }

  const { data, error } = await supabase
    .from("challenge_entries")
    .insert({
      challenge_id: challenge.id,
      pnl: toDbNumeric(0),
      rank: null,
      sharpe_score: toDbNumeric(0, 6),
      user_id: user.id,
      wallet_address: input.walletAddress,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  await syncChallengeRanks(challenge.id);

  const { data: refreshedEntry, error: refreshedError } = await supabase
    .from("challenge_entries")
    .select("*")
    .eq("id", data.id)
    .single();

  if (refreshedError) {
    throw new Error(refreshedError.message);
  }

  return refreshedEntry as ChallengeEntryRecord;
}

export async function getChallengeLeaderboard(challengeId?: string | null) {
  await ensureWeeklyChallenges();
  await syncChallengeStatuses();

  const supabase = createSupabaseServerClient();
  let challenge: ChallengeRecord | null = null;
  let activeChallenges: ChallengeRecord[] = [];

  if (challengeId) {
    const result = await supabase
      .from("challenges")
      .select("*")
      .eq("id", challengeId)
      .maybeSingle();

    if (result.error) {
      throw new Error(result.error.message);
    }

    challenge = (result.data ?? null) as ChallengeRecord | null;
    activeChallenges = challenge ? [challenge] : [];
  }

  if (!challengeId) {
    const result = await supabase
      .from("challenges")
      .select("*")
      .eq("status", "active")
      .order("start_time", { ascending: false });

    if (result.error) {
      throw new Error(result.error.message);
    }

    activeChallenges = getCanonicalChallenges(
      (result.data ?? []) as ChallengeRecord[],
    );
  }

  if (activeChallenges.length === 0) {
    return {
      challenge: null,
      rows: [] as ChallengeLeaderboardRow[],
    };
  }

  const selectedChallenge = challengeId ? activeChallenges[0] ?? null : null;
  const challengeMap = new Map(
    activeChallenges.map((entry) => [entry.id, entry]),
  );

  const { data: entriesData, error: entriesError } = await supabase
    .from("challenge_entries")
    .select("*")
    .in(
      "challenge_id",
      activeChallenges.map((entry) => entry.id),
    );

  if (entriesError) {
    throw new Error(entriesError.message);
  }

  const entries = (entriesData ?? []) as ChallengeEntryRecord[];
  const users = await getArenaUsersByIds(entries.map((entry) => entry.user_id));
  const userMap = new Map(users.map((user) => [user.id, user]));
  const rows = entries
    .map((entry) => {
      const relatedChallenge = challengeMap.get(entry.challenge_id);

      if (!relatedChallenge) {
        return null;
      }

      return {
        challenge: relatedChallenge,
        entry,
        pnl: parseNumeric(entry.pnl),
        sharpe: parseNumeric(entry.sharpe_score),
        user: userMap.get(entry.user_id) ?? null,
      } satisfies ChallengeLeaderboardRow;
    })
    .filter((entry): entry is ChallengeLeaderboardRow => Boolean(entry))
    .sort(
      (left, right) =>
        sortTier(left.challenge.tier, right.challenge.tier) ||
        (left.entry.rank ?? Number.MAX_SAFE_INTEGER) -
          (right.entry.rank ?? Number.MAX_SAFE_INTEGER) ||
        right.sharpe - left.sharpe,
    );

  return {
    challenge: selectedChallenge,
    rows,
  };
}
