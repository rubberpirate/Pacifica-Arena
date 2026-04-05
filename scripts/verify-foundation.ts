import { loadLocalEnv } from "./load-local-env";
import { runSortOrderSelfTest } from "../src/lib/sign";
import { getMarkPrices, PACIFICA_TESTNET_API_URL } from "../src/lib/pacifica";

loadLocalEnv();

async function main() {
  const checks: Array<{ label: string; ok: boolean; detail: string }> = [];

  try {
    runSortOrderSelfTest();
    checks.push({
      label: "Signing sort order",
      ok: true,
      detail: "Recursive alphabetical sorting is valid.",
    });
  } catch (error) {
    checks.push({
      label: "Signing sort order",
      ok: false,
      detail:
        error instanceof Error ? error.message : "Signing sort order failed.",
    });
  }

  try {
    const prices = await getMarkPrices({
      baseUrl: process.env.PACIFICA_API_URL ?? PACIFICA_TESTNET_API_URL,
      symbols: ["BTC", "ETH", "SOL"],
    });
    const symbols = prices.map((price) => price.symbol).join(", ");
    checks.push({
      label: "Pacifica mark prices",
      ok: prices.length > 0,
      detail: prices.length
        ? `Fetched ${prices.length} price records: ${symbols}`
        : "No prices returned.",
    });
  } catch (error) {
    checks.push({
      label: "Pacifica mark prices",
      ok: false,
      detail:
        error instanceof Error ? error.message : "Unable to fetch prices.",
    });
  }

  checks.push({
    label: "Privy env",
    ok: Boolean(process.env.NEXT_PUBLIC_PRIVY_APP_ID),
    detail: process.env.NEXT_PUBLIC_PRIVY_APP_ID
      ? "NEXT_PUBLIC_PRIVY_APP_ID is configured."
      : "Missing NEXT_PUBLIC_PRIVY_APP_ID.",
  });

  checks.push({
    label: "Supabase browser env",
    ok:
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    detail:
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
        ? "Supabase browser env is configured."
        : "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.",
  });

  checks.push({
    label: "Supabase DB URL",
    ok: Boolean(process.env.SUPABASE_DB_URL),
    detail: process.env.SUPABASE_DB_URL
      ? "SUPABASE_DB_URL is available for db:migrate."
      : "Missing SUPABASE_DB_URL. db:migrate will not run yet.",
  });

  const failedChecks = checks.filter((check) => !check.ok);

  for (const check of checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"} ${check.label}: ${check.detail}`);
  }

  if (failedChecks.length > 0) {
    process.exit(1);
  }
}

void main();
