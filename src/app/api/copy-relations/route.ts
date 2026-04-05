import { revalidatePath } from "next/cache";
import { followTrader, getFollowState } from "@/lib/copy-trading";

export const dynamic = "force-dynamic";

type FollowTraderRequest = {
  leaderId?: string;
  privyId?: string;
  walletAddress?: string;
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leaderId = searchParams.get("leaderId");
    const privyId = searchParams.get("privyId");

    if (!leaderId || !privyId) {
      return Response.json(
        { error: "leaderId and privyId are required." },
        { status: 400 },
      );
    }

    const isFollowing = await getFollowState({ leaderId, privyId });

    return Response.json({ isFollowing });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load follow state.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FollowTraderRequest;

    if (!body.leaderId || !body.privyId || !body.walletAddress) {
      return Response.json(
        { error: "leaderId, privyId, and walletAddress are required." },
        { status: 400 },
      );
    }

    const relation = await followTrader({
      leaderId: body.leaderId,
      privyId: body.privyId,
      walletAddress: body.walletAddress,
    });

    revalidatePath("/leaderboard");
    revalidatePath("/portfolio");
    revalidatePath(`/profile/${body.leaderId}`);

    return Response.json({ relation }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to follow trader.",
      },
      { status: 500 },
    );
  }
}
