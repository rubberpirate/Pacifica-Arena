import { getCopyTradingSnapshot } from "@/lib/copy-trading";
import { getPortfolioData } from "@/lib/profiles";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const privyId = searchParams.get("privyId");
    const walletAddress = searchParams.get("walletAddress");

    if (!privyId || !walletAddress) {
      return Response.json(
        { error: "privyId and walletAddress are required." },
        { status: 400 },
      );
    }

    const [portfolio, copyTrading] = await Promise.all([
      getPortfolioData({ privyId, walletAddress }),
      getCopyTradingSnapshot(privyId),
    ]);

    return Response.json({
      copyTrading: {
        copiedTrades: copyTrading.copiedTrades,
        credential: copyTrading.credential
          ? {
              agent_wallet: copyTrading.credential.agent_wallet,
              allocation_ratio: copyTrading.credential.allocation_ratio,
              is_enabled: copyTrading.credential.is_enabled,
              pacifica_account: copyTrading.credential.pacifica_account,
              slippage_percent: copyTrading.credential.slippage_percent,
            }
          : null,
        following: copyTrading.following,
      },
      portfolio,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to load portfolio.",
      },
      { status: 500 },
    );
  }
}
