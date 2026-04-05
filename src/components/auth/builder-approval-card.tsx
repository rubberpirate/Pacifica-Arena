"use client";

import { useEffect, useMemo, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import {
  useSignMessage,
  useWallets as useSolanaWallets,
} from "@privy-io/react-auth/solana";
import { BadgeCheck, LoaderCircle, Shield, Waves } from "lucide-react";
import type { BuilderApproval } from "@/lib/builder";
import { createApproveBuilderCodePayload } from "@/lib/builder";
import { signPacificaPayloadWithSigner } from "@/lib/sign";
import { Button } from "@/components/ui/button";

type BuilderApprovalCardProps = {
  builderCode: string;
  maxFeeRate: string;
};

type LoadState = "idle" | "loading" | "loaded" | "error";
type ApprovalState = "idle" | "submitting" | "approved" | "error";

export function BuilderApprovalCard({
  builderCode,
  maxFeeRate,
}: BuilderApprovalCardProps) {
  const { authenticated } = usePrivy();
  const { ready, wallets } = useSolanaWallets();
  const { signMessage } = useSignMessage();
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [approvalState, setApprovalState] = useState<ApprovalState>("idle");
  const [approvalMessage, setApprovalMessage] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<BuilderApproval[]>([]);

  const wallet = useMemo(() => wallets[0] ?? null, [wallets]);
  const isApproved = approvals.some(
    (approval) => approval.builder_code === builderCode,
  );

  useEffect(() => {
    if (!authenticated || !wallet?.address) {
      setApprovals([]);
      setLoadState("idle");
      return;
    }

    let cancelled = false;
    const walletAddress = wallet.address;

    async function loadApprovals() {
      setLoadState("loading");

      try {
        const response = await fetch(
          `/api/pacifica/builder-approval?account=${encodeURIComponent(walletAddress)}&builderCode=${encodeURIComponent(builderCode)}&network=testnet`,
          { cache: "no-store" },
        );
        const payload = (await response.json()) as {
          approvals?: BuilderApproval[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to load approvals.");
        }

        if (!cancelled) {
          setApprovals(payload.approvals ?? []);
          setLoadState("loaded");
          if ((payload.approvals ?? []).length > 0) {
            setApprovalState("approved");
          }
        }
      } catch (error) {
        if (!cancelled) {
          setLoadState("error");
          setApprovalMessage(
            error instanceof Error ? error.message : "Unable to load approvals.",
          );
        }
      }
    }

    void loadApprovals();

    return () => {
      cancelled = true;
    };
  }, [authenticated, builderCode, wallet?.address]);

  async function handleApprove() {
    if (!wallet) {
      return;
    }

    setApprovalState("submitting");
    setApprovalMessage("Requesting wallet signature...");

    try {
      const signedPayload = await signPacificaPayloadWithSigner(
        createApproveBuilderCodePayload(builderCode, maxFeeRate),
        {
          account: wallet.address,
          sign: async (message) => {
            const result = await signMessage({ message, wallet });
            return result.signature;
          },
        },
      );

      setApprovalMessage("Submitting signed approval to Pacifica...");

      const response = await fetch(
        "/api/pacifica/builder-approval?network=testnet",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(signedPayload),
        },
      );

      const payload = (await response.json()) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to approve builder code.");
      }

      setApprovals((currentApprovals) => [
        ...currentApprovals.filter(
          (approval) => approval.builder_code !== builderCode,
        ),
        {
          builder_code: builderCode,
          max_fee_rate: maxFeeRate,
          updated_at: Date.now(),
        },
      ]);
      setApprovalState("approved");
      setApprovalMessage("Builder code approved for this wallet.");
    } catch (error) {
      setApprovalState("error");
      setApprovalMessage(
        error instanceof Error ? error.message : "Unable to approve builder code.",
      );
    }
  }

  return (
    <section className="rounded-[2rem] border border-border/70 bg-card/90 p-8 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/30 text-accent-foreground">
          <Waves className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Builder code approval</h2>
          <p className="text-sm text-muted-foreground">
            One-time Pacifica approval for copy and agent execution.
          </p>
        </div>
      </div>

      <div className="mt-8 space-y-4 rounded-[1.5rem] border border-border/70 bg-background/70 p-5">
        <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-card p-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
              Builder code
            </p>
            <p className="mt-1 font-mono text-sm">{builderCode}</p>
          </div>
          {isApproved ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
              <BadgeCheck className="h-3.5 w-3.5" />
              Approved
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              <Shield className="h-3.5 w-3.5" />
              Pending
            </span>
          )}
        </div>

        {!authenticated ? (
          <p className="text-sm leading-6 text-muted-foreground">
            Sign in first to check approval status for the embedded wallet.
          </p>
        ) : !ready ? (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Loading wallet interface...
          </div>
        ) : !wallet ? (
          <p className="text-sm leading-6 text-muted-foreground">
            No Solana embedded wallet is available yet. Finish login and let
            Privy provision the wallet first.
          </p>
        ) : (
          <>
            <div className="text-sm leading-6 text-muted-foreground">
              <p>Wallet: <span className="font-mono">{wallet.address}</span></p>
              <p>Max fee rate: <span className="font-mono">{maxFeeRate}</span></p>
            </div>

            {!isApproved ? (
              <Button
                className="w-full"
                onClick={() => void handleApprove()}
                disabled={approvalState === "submitting" || loadState === "loading"}
              >
                {approvalState === "submitting" ? "Approving..." : "Approve builder code"}
              </Button>
            ) : null}
          </>
        )}

        {approvalMessage ? (
          <p
            className={`text-sm ${
              approvalState === "error" || loadState === "error"
                ? "text-destructive"
                : "text-muted-foreground"
            }`}
          >
            {approvalMessage}
          </p>
        ) : null}
      </div>
    </section>
  );
}
