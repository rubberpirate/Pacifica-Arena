import { getLeaderboardPayload } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await getLeaderboardPayload();
    return Response.json(payload);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to load leaderboard.",
      },
      { status: 500 },
    );
  }
}
