import { revalidatePath } from "next/cache";
import { getCopyTradingSnapshot, saveCopyTradeCredential } from "@/lib/copy-trading";

export const dynamic = "force-dynamic";

type SaveCopyCredentialRequest = {
  agentWallet?: string | null;
  allocationRatio?: number;
  isEnabled?: boolean;
  pacificaAccount?: string;
  privateKey?: string;
  privyId?: string;
  slippagePercent?: number;
  walletAddress?: string;
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const privyId = searchParams.get("privyId");

    if (!privyId) {
      return Response.json(
        { error: "privyId is required." },
        { status: 400 },
      );
    }

    const snapshot = await getCopyTradingSnapshot(privyId);

    return Response.json({
      credential: snapshot.credential
        ? {
            account: snapshot.credential.pacifica_account,
            agentWallet: snapshot.credential.agent_wallet,
            allocationRatio: snapshot.credential.allocation_ratio,
            isEnabled: snapshot.credential.is_enabled,
            slippagePercent: snapshot.credential.slippage_percent,
          }
        : null,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load copy-trade credentials.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SaveCopyCredentialRequest;

    if (
      !body.privyId ||
      !body.walletAddress ||
      !body.pacificaAccount ||
      !body.privateKey
    ) {
      return Response.json(
        {
          error:
            "privyId, walletAddress, pacificaAccount, and privateKey are required.",
        },
        { status: 400 },
      );
    }

    const credential = await saveCopyTradeCredential({
      agentWallet: body.agentWallet,
      allocationRatio: body.allocationRatio,
      isEnabled: body.isEnabled,
      pacificaAccount: body.pacificaAccount,
      privateKey: body.privateKey,
      privyId: body.privyId,
      slippagePercent: body.slippagePercent,
      walletAddress: body.walletAddress,
    });

    revalidatePath("/portfolio");

    return Response.json({ credential }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to save copy-trade credentials.",
      },
      { status: 500 },
    );
  }
}
