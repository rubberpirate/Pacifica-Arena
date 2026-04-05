import {
  postSigned,
  resolvePacificaApiUrl,
  type PacificaRequestOptions,
} from "@/lib/pacifica";
import {
  type PacificaSignedPayload,
  signPacificaPayload,
  type PacificaPrivateKeyInput,
} from "@/lib/sign";

export type PacificaWalletCredentials = {
  account?: string;
  agentWallet?: string | null;
  privateKey: PacificaPrivateKeyInput;
};

export type BuilderApproval = {
  builder_code: string;
  description?: string;
  max_fee_rate: string;
  updated_at: number;
};

type ApproveBuilderCodePayload = {
  builder_code: string;
  max_fee_rate: string;
};

export function createApproveBuilderCodePayload(
  builderCode: string,
  maxFeeRate: string,
): {
  data: ApproveBuilderCodePayload;
  expiry_window: number;
  type: "approve_builder_code";
} {
  return {
    data: {
      builder_code: builderCode,
      max_fee_rate: maxFeeRate,
    },
    expiry_window: 5_000,
    type: "approve_builder_code",
  };
}

export async function approveBuilderCode(
  wallet: PacificaWalletCredentials,
  builderCode: string,
  maxFeeRate: string,
  options: PacificaRequestOptions = {},
) {
  const signedPayload = signPacificaPayload<ApproveBuilderCodePayload>(
    createApproveBuilderCodePayload(builderCode, maxFeeRate),
    wallet,
  );

  return approveBuilderCodeWithSignedPayload(signedPayload, options);
}

export async function approveBuilderCodeWithSignedPayload(
  signedPayload: PacificaSignedPayload<ApproveBuilderCodePayload>,
  options: PacificaRequestOptions = {},
) {
  return postSigned("/account/builder_codes/approve", signedPayload, options);
}

export async function checkBuilderApproval(
  account: string,
  options: PacificaRequestOptions = {},
): Promise<BuilderApproval[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = resolvePacificaApiUrl(options);
  const response = await fetchImpl(
    `${baseUrl}/account/builder_codes/approvals?account=${encodeURIComponent(account)}`,
    {
      cache: "no-store",
    },
  );

  const payload = (await response.json()) as {
    data?: BuilderApproval[];
    error?: string | null;
    success?: boolean;
  };

  if (!response.ok || payload.success === false) {
    throw new Error(
      payload.error ?? `Pacifica approval check failed with ${response.status}.`,
    );
  }

  return payload.data ?? [];
}
