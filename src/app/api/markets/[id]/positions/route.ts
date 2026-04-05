import { revalidatePath } from "next/cache";
import { createPredictionPosition } from "@/lib/markets";

export const dynamic = "force-dynamic";

type CreatePositionRequest = {
  amount?: number | string;
  privyId?: string;
  side?: "yes" | "no";
  walletAddress?: string;
};

export async function POST(
  request: Request,
  context: RouteContext<"/api/markets/[id]/positions">,
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as CreatePositionRequest;

    if (!body.side || !body.privyId || !body.walletAddress) {
      return Response.json(
        { error: "privyId, walletAddress, and side are required." },
        { status: 400 },
      );
    }

    const result = await createPredictionPosition({
      amount: Number(body.amount),
      marketId: id,
      privyId: body.privyId,
      side: body.side,
      walletAddress: body.walletAddress,
    });

    revalidatePath("/markets");
    revalidatePath(`/markets/${id}`);

    return Response.json(result, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create position.",
      },
      { status: 500 },
    );
  }
}
