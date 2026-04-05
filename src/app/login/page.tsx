import Link from "next/link";
import { BuilderApprovalCard } from "@/components/auth/builder-approval-card";
import { LoginCard } from "@/components/auth/login-card";
import { getConfiguredBuilderCode } from "@/lib/markets";

export default function LoginPage() {
  const hasPrivyAppId = Boolean(process.env.NEXT_PUBLIC_PRIVY_APP_ID);
  const builderCode = getConfiguredBuilderCode();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-6 py-12 sm:px-10">
      <div className="grid w-full gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-[2rem] border border-border/70 bg-card/90 p-8 backdrop-blur">
          <p className="text-sm font-medium uppercase tracking-[0.28em] text-muted-foreground">
            Privy Onboarding
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">
            Social login first. Embedded Solana wallet created on entry.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            This is the minimal auth surface for the foundation stage. Once the
            user signs in with Google or Twitter, the app can sync their Privy
            identity and wallet address into Supabase.
          </p>

          <div className="mt-8 rounded-[1.5rem] border border-border/70 bg-background/70 p-5 text-sm leading-6 text-muted-foreground">
            {!hasPrivyAppId ? (
              <>
                <p className="font-medium text-foreground">
                  Privy is not configured yet.
                </p>
                <p className="mt-2">
                  Add <code>NEXT_PUBLIC_PRIVY_APP_ID</code> to your local env
                  file to enable the login flow.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-foreground">Configured flow</p>
                <p className="mt-2">
                  Supported methods: Wallet, Google, Twitter. Embedded wallet
                  chain: Solana. Builder approval becomes active once the team
                  publishes a live builder code.
                </p>
              </>
            )}
          </div>

          <Link
            href="/"
            className="mt-6 inline-flex text-sm font-medium text-primary hover:opacity-80"
          >
            Back to foundation shell
          </Link>
        </section>

        {hasPrivyAppId ? (
          <div className="grid gap-6">
            <LoginCard enabled />
            {builderCode ? (
              <BuilderApprovalCard builderCode={builderCode} maxFeeRate="0.001" />
            ) : (
              <section className="rounded-[2rem] border border-border/70 bg-card/90 p-8 backdrop-blur">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-5 text-sm leading-6 text-muted-foreground">
                  <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
                    Builder code pending
                  </p>
                  <h2 className="mt-3 text-xl font-semibold text-foreground">
                    Approval is optional for now.
                  </h2>
                  <p className="mt-3">
                    The dev team has not issued the live builder code yet, so
                    market creation and staking stay unlocked without this extra
                    approval step.
                  </p>
                </div>
              </section>
            )}
          </div>
        ) : (
          <section className="rounded-[2rem] border border-border/70 bg-card/90 p-8 backdrop-blur">
            <div className="flex h-full flex-col justify-between rounded-[1.5rem] border border-dashed border-border/70 bg-background/70 p-6">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.24em] text-muted-foreground">
                  Awaiting config
                </p>
                <h2 className="mt-4 text-2xl font-semibold">
                  Privy app ID required
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Populate <code>NEXT_PUBLIC_PRIVY_APP_ID</code> and reload this
                  route to enable Google and Twitter sign-in.
                </p>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
