"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { Button } from "@/components/ui/button";

type FollowCopyButtonProps = {
  leaderId: string;
};

export function FollowCopyButton({ leaderId }: FollowCopyButtonProps) {
  const { authenticated, user } = usePrivy();
  const { wallets } = useSolanaWallets();
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const walletAddress = useMemo(() => wallets[0]?.address ?? null, [wallets]);

  const loadState = useEffectEvent(async () => {
    if (!authenticated || !user?.id) {
      setIsFollowing(false);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/copy-relations?leaderId=${encodeURIComponent(leaderId)}&privyId=${encodeURIComponent(user.id)}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as {
        error?: string;
        isFollowing?: boolean;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to load follow state.");
      }

      setIsFollowing(Boolean(payload.isFollowing));
      setMessage(null);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to load follow state.",
      );
    } finally {
      setLoading(false);
    }
  });

  useEffect(() => {
    void loadState();
  }, [authenticated, leaderId, user?.id]);

  async function follow() {
    if (!authenticated || !user?.id || !walletAddress) {
      setMessage("Login first to follow this trader.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/copy-relations", {
        body: JSON.stringify({
          leaderId,
          privyId: user.id,
          walletAddress,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to follow trader.");
      }

      setIsFollowing(true);
      setMessage("Follow relationship created. Copy execution can now watch this trader.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to follow trader.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button
        onClick={() => void follow()}
        disabled={loading || submitting || isFollowing}
      >
        {loading
          ? "Checking..."
          : isFollowing
            ? "Following"
            : submitting
              ? "Following..."
              : "Follow & copy"}
      </Button>
      {message ? (
        <p className="text-sm text-muted-foreground">{message}</p>
      ) : null}
    </div>
  );
}
