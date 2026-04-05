import {
  getMarkPrices,
  PACIFICA_MAINNET_API_URL,
  PACIFICA_TESTNET_API_URL,
} from "@/lib/pacifica";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbols = searchParams.get("symbols")?.split(",").filter(Boolean);
  const network = searchParams.get("network") === "mainnet" ? "mainnet" : "testnet";

  const baseUrl =
    network === "mainnet"
      ? PACIFICA_MAINNET_API_URL
      : PACIFICA_TESTNET_API_URL;

  const prices = await getMarkPrices({ baseUrl, symbols });
  const normalizedSymbols = symbols?.map((symbol) => symbol.toUpperCase());
  const filteredPrices = normalizedSymbols?.length
    ? prices.filter((price) => normalizedSymbols.includes(price.symbol.toUpperCase()))
    : prices;

  return Response.json({
    baseUrl,
    network,
    prices: filteredPrices,
  });
}
