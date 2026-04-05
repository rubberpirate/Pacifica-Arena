"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_CREATION_FEE,
  DEFAULT_STAKE_MINIMUM,
  formatTokenAmount,
} from "@/lib/market-utils";

type CreateMarketModalProps = {
  assets: string[];
};

const inputClassName =
  "w-full rounded-2xl border border-border/70 bg-background/80 px-4 py-3 text-sm outline-none focus:border-primary/45 focus:ring-2 focus:ring-primary/20";

export function CreateMarketModal({ assets }: CreateMarketModalProps) {
  const router = useRouter();
  const { authenticated, user } = usePrivy();
  const { wallets } = useSolanaWallets();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    asset: assets[0] ?? "BTC",
    deadline: "",
    description: "",
    direction: "above",
    stakeMinimum: String(DEFAULT_STAKE_MINIMUM),
    targetPrice: "",
    title: "",
  });

  const primaryWallet = useMemo(() => wallets[0] ?? null, [wallets]);

  function resetForm() {
    setForm({
      asset: assets[0] ?? "BTC",
      deadline: "",
      description: "",
      direction: "above",
      stakeMinimum: String(DEFAULT_STAKE_MINIMUM),
      targetPrice: "",
      title: "",
    });
    setError(null);
  }

  function closeModal() {
    setOpen(false);
    resetForm();
  }

  function handleSubmit() {
    const deadlineMs = new Date(form.deadline).getTime();

    if (!authenticated || !user?.id || !primaryWallet?.address) {
      setError("Login with Privy first so the market can be attributed to you.");
      return;
    }

    if (!form.title.trim() || !form.targetPrice.trim()) {
      setError("Title and target price are required.");
      return;
    }

    if (Number.isNaN(deadlineMs) || deadlineMs <= Date.now()) {
      setError("Deadline must be in the future.");
      return;
    }

    startTransition(async () => {
      setError(null);

      const response = await fetch("/api/markets", {
        body: JSON.stringify({
          asset: form.asset,
          deadline: new Date(form.deadline).toISOString(),
          description: form.description,
          direction: form.direction,
          privyId: user.id,
          stakeMinimum: Number(form.stakeMinimum),
          targetPrice: Number(form.targetPrice),
          title: form.title,
          walletAddress: primaryWallet.address,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });

      const payload = (await response.json()) as {
        error?: string;
        market?: { id: string };
      };

      if (!response.ok || !payload.market?.id) {
        setError(payload.error ?? "Unable to create market.");
        return;
      }

      closeModal();
      router.push(`/markets/${payload.market.id}`);
      router.refresh();
    });
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Create market
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/15 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-2xl rounded-[2rem] border border-border/70 bg-card p-6 shadow-[0_24px_120px_-64px_rgba(15,23,42,0.55)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                  New prediction market
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                  Set the target, window, and minimum stake.
                </h2>
              </div>

              <button
                aria-label="Close market modal"
                className="rounded-full border border-border/70 p-2 text-muted-foreground hover:bg-secondary"
                onClick={closeModal}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm">
                <span className="font-medium">Title</span>
                <input
                  className={inputClassName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Will BTC close above 110k by Friday?"
                  type="text"
                  value={form.title}
                />
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium">Asset</span>
                <select
                  className={inputClassName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      asset: event.target.value,
                    }))
                  }
                  value={form.asset}
                >
                  {assets.map((asset) => (
                    <option key={asset} value={asset}>
                      {asset}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium">Target price</span>
                <input
                  className={inputClassName}
                  inputMode="decimal"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      targetPrice: event.target.value,
                    }))
                  }
                  placeholder="110000"
                  step="0.01"
                  type="number"
                  value={form.targetPrice}
                />
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium">Direction</span>
                <select
                  className={inputClassName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      direction: event.target.value,
                    }))
                  }
                  value={form.direction}
                >
                  <option value="above">Above</option>
                  <option value="below">Below</option>
                </select>
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium">Deadline</span>
                <input
                  className={inputClassName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      deadline: event.target.value,
                    }))
                  }
                  type="datetime-local"
                  value={form.deadline}
                />
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium">Stake minimum</span>
                <input
                  className={inputClassName}
                  inputMode="decimal"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      stakeMinimum: event.target.value,
                    }))
                  }
                  step="0.01"
                  type="number"
                  value={form.stakeMinimum}
                />
              </label>

              <label className="space-y-2 text-sm md:col-span-2">
                <span className="font-medium">Description</span>
                <textarea
                  className={`${inputClassName} min-h-28 resize-none`}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Context, thesis, or what traders should watch."
                  value={form.description}
                />
              </label>
            </div>

            <div className="mt-6 rounded-[1.5rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
              Creation fee recorded in DB only for hackathon scoring:{" "}
              <span className="font-semibold text-foreground">
                {formatTokenAmount(DEFAULT_CREATION_FEE, 2)}
              </span>
            </div>

            {error ? (
              <p className="mt-4 text-sm text-destructive">{error}</p>
            ) : null}

            {!authenticated ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Login is required before creating a market.{" "}
                <Link className="text-primary hover:opacity-80" href="/login">
                  Open login
                </Link>
              </p>
            ) : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button onClick={closeModal} type="button" variant="outline">
                Cancel
              </Button>
              <Button
                disabled={isPending}
                onClick={handleSubmit}
                type="button"
              >
                {isPending ? "Creating..." : "Create market"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
