import { revalidatePath } from "next/cache";
import {
  createPredictionMarket,
  listPredictionMarkets,
} from "@/lib/markets";
import { normalizeStatusFilter } from "@/lib/market-utils";

export const dynamic = "force-dynamic";

type CreateMarketRequest = {
  asset?: string;
  deadline?: string;
  description?: string;
  direction?: "above" | "below";
  privyId?: string;
  stakeMinimum?: number | string;
  targetPrice?: number | string;
  title?: string;
  walletAddress?: string;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = normalizeStatusFilter(searchParams.get("status"));
  const markets = await listPredictionMarkets();
  const filteredMarkets = markets.filter(
    (market) => market.statusFilter === filter,
  );

  return Response.json({
    filter,
    markets: filteredMarkets,
    total: markets.length,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateMarketRequest;

    if (
      !body.title ||
      !body.asset ||
      !body.direction ||
      !body.deadline ||
      !body.privyId ||
      !body.walletAddress
    ) {
      return Response.json(
        { error: "Missing required market creation fields." },
        { status: 400 },
      );
    }

    const market = await createPredictionMarket({
      asset: body.asset,
      deadline: body.deadline,
      description: body.description,
      direction: body.direction,
      privyId: body.privyId,
      stakeMinimum: Number(body.stakeMinimum ?? 10),
      targetPrice: Number(body.targetPrice),
      title: body.title,
      walletAddress: body.walletAddress,
    });

    revalidatePath("/markets");
    revalidatePath(`/markets/${market.id}`);

    return Response.json({ market }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create market.",
      },
      { status: 500 },
    );
  }
}
