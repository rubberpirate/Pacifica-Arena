"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { AlertTriangle, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

type StakePanelProps = {
  builderCode: string | null;
  deadline: string;
  marketId: string;
  marketStatus: "open" | "closed" | "resolved";
  stakeMinimum: number;
  network: "mainnet" | "testnet";
};

const inputClassName =
  "w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 text-sm outline-none focus:border-primary/45 focus:ring-2 focus:ring-primary/20";

type ApprovalState = "idle" | "loading" | "approved" | "missing" | "error";

export function StakePanel({
  builderCode,
  deadline,
  marketId,
  marketStatus,
  network,
  stakeMinimum,
}: StakePanelProps) {
  const router = useRouter();
  const { authenticated, user } = usePrivy();
  const { wallets } = useSolanaWallets();
  const [selectedSide, setSelectedSide] = useState<"yes" | "no">("yes");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [approvalState, setApprovalState] = useState<ApprovalState>("idle");
  const [isPending, startTransition] = useTransition();

  const wallet = useMemo(() => wallets[0] ?? null, [wallets]);
  const marketClosed =
    marketStatus !== "open" || new Date(deadline).getTime() <= Date.now();
  const builderApprovalRequired = Boolean(builderCode);

  useEffect(() => {
    if (!builderApprovalRequired) {
      setApprovalState("approved");
      return;
    }

    if (!authenticated || !wallet?.address) {
      setApprovalState("idle");
      return;
    }

    let cancelled = false;

    async function loadApprovals() {
      setApprovalState("loading");

      try {
        const response = await fetch(
          `/api/pacifica/builder-approval?account=${encodeURIComponent(wallet.address)}&builderCode=${encodeURIComponent(builderCode ?? "")}&network=${network}`,
          { cache: "no-store" },
        );
        const payload = (await response.json()) as {
          approvals?: Array<{ builder_code: string }>;
        };

        if (!response.ok) {
          throw new Error("Unable to check builder code approval.");
        }

        if (!cancelled) {
          setApprovalState(
            (payload.approvals ?? []).length > 0 ? "approved" : "missing",
          );
        }
      } catch {
        if (!cancelled) {
          setApprovalState("error");
        }
      }
    }

    void loadApprovals();

    return () => {
      cancelled = true;
    };
  }, [authenticated, builderApprovalRequired, builderCode, network, wallet?.address]);

  function submitStake() {
    if (!authenticated || !user?.id || !wallet?.address) {
      setMessage("Login with Privy before taking a position.");
      return;
    }

    if (builderApprovalRequired && approvalState !== "approved") {
      setMessage(
        `Approve builder code ${builderCode} on the login screen before staking.`,
      );
      return;
    }

    if (Number.parseFloat(amount) < stakeMinimum) {
      setMessage(`Minimum stake is ${stakeMinimum.toFixed(2)}.`);
      return;
    }

    startTransition(async () => {
      setMessage(null);

      const response = await fetch(`/api/markets/${marketId}/positions`, {
        body: JSON.stringify({
          amount: Number(amount),
          privyId: user.id,
          side: selectedSide,
          walletAddress: wallet.address,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });

      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        setMessage(payload.error ?? "Unable to create position.");
        return;
      }

      setAmount("");
      setMessage("Position recorded.");
      router.refresh();
    });
  }

  return (
    <section className="rounded-[2rem] border border-border/70 bg-card/88 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
            Stake flow
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            Take the YES or NO side.
          </h2>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
          <Shield className="h-3.5 w-3.5" />
          {!builderApprovalRequired
            ? "Approval optional"
            : approvalState === "approved"
              ? "Builder approved"
              : "Approval required"}
        </span>
      </div>

      <div className="mt-6 grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          {(["yes", "no"] as const).map((side) => (
            <button
              key={side}
              className={`rounded-[1.5rem] border px-4 py-4 text-left ${
                selectedSide === side
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "border-border/70 bg-background/70 text-muted-foreground"
              }`}
              onClick={() => setSelectedSide(side)}
              type="button"
            >
              <p className="text-xs uppercase tracking-[0.22em]">
                {side}
              </p>
              <p className="mt-2 text-lg font-semibold">
                {side === "yes" ? "Hits the target" : "Misses the target"}
              </p>
            </button>
          ))}
        </div>

        <label className="space-y-2 text-sm">
          <span className="font-medium">Stake amount</span>
          <input
            className={inputClassName}
            inputMode="decimal"
            min={stakeMinimum}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={stakeMinimum.toFixed(2)}
            step="0.01"
            type="number"
            value={amount}
          />
        </label>

        <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
          <p>Minimum stake: {stakeMinimum.toFixed(2)}</p>
          <p className="mt-1">
            Builder code: {builderCode ?? "Not required yet"}
          </p>
        </div>

        {!authenticated ? (
          <p className="inline-flex items-start gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4" />
            Login is required before staking.{" "}
            <Link className="text-primary hover:opacity-80" href="/login">
              Open login
            </Link>
          </p>
        ) : builderApprovalRequired && approvalState === "missing" ? (
          <p className="inline-flex items-start gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4" />
            Builder approval is missing for this wallet.{" "}
            <Link className="text-primary hover:opacity-80" href="/login">
              Approve on login screen
            </Link>
          </p>
        ) : builderApprovalRequired && approvalState === "error" ? (
          <p className="text-sm text-destructive">
            Unable to verify builder approval right now.
          </p>
        ) : !builderApprovalRequired ? (
          <p className="text-sm text-muted-foreground">
            Builder approval is temporarily optional until the team issues the
            live code.
          </p>
        ) : null}

        {message ? (
          <p
            className={`text-sm ${
              message === "Position recorded."
                ? "text-muted-foreground"
                : "text-destructive"
            }`}
          >
            {message}
          </p>
        ) : null}

        <Button
          disabled={
            isPending ||
            marketClosed ||
            !authenticated ||
            (builderApprovalRequired && approvalState !== "approved")
          }
          onClick={submitStake}
          type="button"
        >
          {marketClosed
            ? "Market closed"
            : isPending
              ? "Submitting..."
              : `Confirm ${selectedSide.toUpperCase()} stake`}
        </Button>
      </div>
    </section>
  );
}
