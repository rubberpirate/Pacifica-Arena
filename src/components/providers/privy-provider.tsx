"use client";

import type { PropsWithChildren } from "react";
import {
  PrivyProvider,
  type PrivyClientConfig,
} from "@privy-io/react-auth";
import { toSolanaWalletConnectors } from "@privy-io/react-auth/solana";

const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

const privyConfig = {
  loginMethods: ["wallet", "google", "twitter"],
  appearance: {
    showWalletLoginFirst: true,
    walletList: ["detected_solana_wallets", "phantom", "solflare", "backpack"],
    walletChainType: "solana-only",
  },
  externalWallets: {
    solana: {
      connectors: toSolanaWalletConnectors(),
    },
  },
  embeddedWallets: {
    ethereum: {
      createOnLogin: "off",
    },
    solana: {
      createOnLogin: "all-users",
    },
    showWalletUIs: true,
  },
} satisfies PrivyClientConfig;

export function PrivyAppProvider({ children }: PropsWithChildren) {
  if (!privyAppId) {
    return <>{children}</>;
  }

  return (
    <PrivyProvider appId={privyAppId} config={privyConfig}>
      {children}
    </PrivyProvider>
  );
}
