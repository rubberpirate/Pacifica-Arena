import { revalidatePath } from "next/cache";
import { getCopyTradingBuilderCode } from "@/lib/copy-trading";
import { ensureWeeklyChallenges, syncChallengeStatuses } from "@/lib/challenges";
import { runChallengeScoring } from "@/lib/scoring";

export const dynamic = "force-dynamic";

async function run() {
  await ensureWeeklyChallenges();
  await syncChallengeStatuses();
  const results = await runChallengeScoring(getCopyTradingBuilderCode() ?? undefined);

  revalidatePath("/challenges");
  revalidatePath("/leaderboard");
  revalidatePath("/portfolio");

  return Response.json({
    results,
    scoredChallenges: results.length,
  });
}

export async function GET() {
  try {
    return await run();
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Scoring job failed.",
      },
      { status: 500 },
    );
  }
}

export async function POST() {
  return GET();
}
