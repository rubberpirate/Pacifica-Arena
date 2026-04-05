"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  useLogin,
  useLogout,
  usePrivy,
} from "@privy-io/react-auth";
import { useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { LoaderCircle, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

type LoginCardProps = {
  enabled: boolean;
};

type SyncState = "idle" | "syncing" | "synced" | "error";

export function LoginCard({ enabled }: LoginCardProps) {
  const { login } = useLogin();
  const { logout } = useLogout();
  const { authenticated, ready, user } = usePrivy();
  const { wallets, ready: walletsReady } = useSolanaWallets();
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [lastSyncedTarget, setLastSyncedTarget] = useState<string | null>(null);
  const inFlightSyncTarget = useRef<string | null>(null);

  const primaryWallet = useMemo(() => wallets[0] ?? null, [wallets]);
  const walletAddress = primaryWallet?.address ?? null;
  const userId = user?.id ?? null;
  const syncTarget = userId && walletAddress ? `${userId}:${walletAddress}` : null;

  useEffect(() => {
    if (!authenticated) {
      setSyncState("idle");
      setSyncMessage(null);
      setLastSyncedTarget(null);
      inFlightSyncTarget.current = null;
      return;
    }

    if (syncTarget && syncTarget !== lastSyncedTarget) {
      setSyncState("idle");
      setSyncMessage(null);
    }
  }, [authenticated, lastSyncedTarget, syncTarget]);

  useEffect(() => {
    if (
      !authenticated ||
      !userId ||
      !walletAddress ||
      !syncTarget ||
      syncTarget === lastSyncedTarget ||
      inFlightSyncTarget.current === syncTarget
    ) {
      return;
    }

    let cancelled = false;
    inFlightSyncTarget.current = syncTarget;

    async function syncUser() {
      setSyncState("syncing");
      setSyncMessage("Syncing authenticated user to Supabase...");

      try {
        const response = await fetch("/api/privy/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            privyId: userId,
            walletAddress,
          }),
        });

        const payload = (await response.json()) as { error?: string };

        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to sync user.");
        }

        if (!cancelled) {
          setLastSyncedTarget(syncTarget);
          setSyncState("synced");
          setSyncMessage("User synced to Supabase.");
        }
      } catch (error) {
        if (!cancelled) {
          setSyncState("error");
          setSyncMessage(
            error instanceof Error ? error.message : "Unable to sync user.",
          );
        }
      } finally {
        if (inFlightSyncTarget.current === syncTarget) {
          inFlightSyncTarget.current = null;
        }
      }
    }

    void syncUser();

    return () => {
      cancelled = true;
    };
  }, [authenticated, lastSyncedTarget, syncTarget, userId, walletAddress]);

  return (
    <section className="rounded-[2rem] border border-border/70 bg-card/90 p-8 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Arena access</h2>
          <p className="text-sm text-muted-foreground">
            Foundation login only. No trading UI yet.
          </p>
        </div>
      </div>

      <div className="mt-8 space-y-4 rounded-[1.5rem] border border-border/70 bg-background/70 p-5">
        {!enabled ? (
          <p className="text-sm leading-6 text-muted-foreground">
            Privy credentials are missing, so this card stays in a safe
            placeholder state until the env file is populated.
          </p>
        ) : !ready ? (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Preparing Privy client...
          </div>
        ) : !authenticated ? (
          <>
            <p className="text-sm leading-6 text-muted-foreground">
              Continue with a Solana wallet, Google, or Twitter. Social sign-in
              will create a Solana embedded wallet automatically after login.
            </p>
            <Button
              className="w-full"
              onClick={() =>
                login({ loginMethods: ["wallet", "google", "twitter"] })
              }
            >
              Continue with Privy
            </Button>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                Connected Privy user
              </p>
              <p className="break-all font-mono text-sm">{userId}</p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Wallet className="h-4 w-4" />
                Embedded wallet
              </div>
              <p className="mt-2 break-all font-mono text-sm text-muted-foreground">
                {walletsReady && primaryWallet
                  ? primaryWallet.address
                  : "Wallet still loading..."}
              </p>
            </div>

            {syncMessage ? (
              <p
                className={`text-sm ${
                  syncState === "error"
                    ? "text-destructive"
                    : "text-muted-foreground"
                }`}
              >
                {syncMessage}
              </p>
            ) : null}

            <Button
              className="w-full"
              variant="outline"
              onClick={() => void logout()}
            >
              Log out
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
