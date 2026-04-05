import { listChallengeLeagues } from "@/lib/challenges";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const walletAddress = searchParams.get("walletAddress");
    const challenges = await listChallengeLeagues(walletAddress);

    return Response.json({ challenges });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load challenge league.",
      },
      { status: 500 },
    );
  }
}
