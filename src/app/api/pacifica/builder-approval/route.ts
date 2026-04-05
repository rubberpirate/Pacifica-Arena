import {
  approveBuilderCodeWithSignedPayload,
  checkBuilderApproval,
} from "@/lib/builder";
import {
  PACIFICA_MAINNET_API_URL,
  PACIFICA_TESTNET_API_URL,
} from "@/lib/pacifica";

export const dynamic = "force-dynamic";

function resolveBaseUrl(network: string | null) {
  return network === "mainnet"
    ? PACIFICA_MAINNET_API_URL
    : PACIFICA_TESTNET_API_URL;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const account = searchParams.get("account");
  const builderCode = searchParams.get("builderCode");
  const baseUrl = resolveBaseUrl(searchParams.get("network"));

  if (!account) {
    return Response.json(
      { error: "Missing account query parameter." },
      { status: 400 },
    );
  }

  try {
    const approvals = await checkBuilderApproval(account, { baseUrl });
    const filteredApprovals = builderCode
      ? approvals.filter((approval) => approval.builder_code === builderCode)
      : approvals;

    return Response.json({ approvals: filteredApprovals });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to fetch builder approvals.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const baseUrl = resolveBaseUrl(searchParams.get("network"));

  try {
    const signedPayload = (await request.json()) as Parameters<
      typeof approveBuilderCodeWithSignedPayload
    >[0];

    const approval = await approveBuilderCodeWithSignedPayload(signedPayload, {
      baseUrl,
    });

    return Response.json({ approval });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to submit builder approval.",
      },
      { status: 500 },
    );
  }
}
