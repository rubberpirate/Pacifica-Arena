import { revalidatePath } from "next/cache";
import { joinChallenge } from "@/lib/challenges";

export const dynamic = "force-dynamic";

type JoinChallengeRequest = {
  avatar?: string | null;
  privyId?: string;
  username?: string | null;
  walletAddress?: string;
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as JoinChallengeRequest;

    if (!body.privyId || !body.walletAddress) {
      return Response.json(
        { error: "privyId and walletAddress are required." },
        { status: 400 },
      );
    }

    const entry = await joinChallenge({
      avatar: body.avatar,
      challengeId: id,
      privyId: body.privyId,
      username: body.username,
      walletAddress: body.walletAddress,
    });

    revalidatePath("/challenges");
    revalidatePath("/leaderboard");
    revalidatePath("/portfolio");

    return Response.json({ entry }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to join challenge.",
      },
      { status: 500 },
    );
  }
}
