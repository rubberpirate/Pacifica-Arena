import type {
  MarketDirection,
  MarketStatus,
  PositionSide,
} from "@/types/database";

export const DEFAULT_CREATION_FEE = 5;
export const DEFAULT_STAKE_MINIMUM = 10;
export const CLOSING_SOON_WINDOW_MS = 1000 * 60 * 60 * 24;

export type MarketStatusFilter = "open" | "closing-soon" | "resolved";

export function parseNumeric(
  value: number | string | null | undefined,
  fallback = 0,
) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }

  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  return fallback;
}

export function toDbNumeric(value: number | string, scale = 8) {
  return parseNumeric(value).toFixed(scale);
}

export function formatUsd(
  value: number | string | null | undefined,
  maximumFractionDigits = 2,
) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits,
    minimumFractionDigits: 0,
    style: "currency",
  }).format(parseNumeric(value));
}

export function formatTokenAmount(
  value: number | string | null | undefined,
  maximumFractionDigits = 2,
) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(parseNumeric(value));
}

export function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}

export function isClosingSoon(
  deadline: Date | string,
  now = new Date(),
  windowMs = CLOSING_SOON_WINDOW_MS,
) {
  const distance = new Date(deadline).getTime() - now.getTime();
  return distance > 0 && distance <= windowMs;
}

export function getPoolSplit(
  yesPool: number | string | null | undefined,
  noPool: number | string | null | undefined,
) {
  const yes = parseNumeric(yesPool);
  const no = parseNumeric(noPool);
  const total = yes + no;

  if (total <= 0) {
    return {
      noPercentage: 50,
      total,
      yesPercentage: 50,
    };
  }

  return {
    noPercentage: (no / total) * 100,
    total,
    yesPercentage: (yes / total) * 100,
  };
}

export function formatCountdown(deadline: Date | string, now = new Date()) {
  const distance = new Date(deadline).getTime() - now.getTime();

  if (distance <= 0) {
    return "Resolution due";
  }

  const minutes = Math.floor(distance / (1000 * 60));
  const hours = Math.floor(distance / (1000 * 60 * 60));
  const days = Math.floor(distance / (1000 * 60 * 60 * 24));

  if (days > 0) {
    return `${days}d ${hours % 24}h left`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m left`;
  }

  return `${Math.max(minutes, 1)}m left`;
}

export function getMarketFilterStatus(
  marketStatus: MarketStatus,
  deadline: Date | string,
  now = new Date(),
): MarketStatusFilter {
  if (marketStatus === "resolved") {
    return "resolved";
  }

  if (marketStatus === "open" && isClosingSoon(deadline, now)) {
    return "closing-soon";
  }

  return "open";
}

export function matchesMarketFilter(
  marketStatus: MarketStatus,
  deadline: Date | string,
  filter: MarketStatusFilter,
  now = new Date(),
) {
  return getMarketFilterStatus(marketStatus, deadline, now) === filter;
}

export function getWinningSide(
  direction: MarketDirection,
  targetPrice: number | string,
  resolutionPrice: number | string,
): PositionSide {
  const target = parseNumeric(targetPrice);
  const resolved = parseNumeric(resolutionPrice);

  if (direction === "above") {
    return resolved >= target ? "yes" : "no";
  }

  return resolved <= target ? "yes" : "no";
}

export function computePayoutAmount(
  stakeAmount: number | string,
  positionSide: PositionSide,
  winningSide: PositionSide,
  winningPool: number,
  totalPool: number,
) {
  const stake = parseNumeric(stakeAmount);

  if (positionSide !== winningSide || winningPool <= 0 || totalPool <= 0) {
    return 0;
  }

  return (stake / winningPool) * totalPool;
}

export function getPlaceholderAgentSplit(
  marketId: string,
  crowdYesPercentage: number,
) {
  const hash = [...marketId].reduce(
    (accumulator, character, index) =>
      accumulator + character.charCodeAt(0) * (index + 3),
    0,
  );
  const drift = ((hash % 28) - 14) * 0.8;
  const contrarianWeight = (50 - crowdYesPercentage) * 0.38;
  const yesPercentage = Math.max(
    16,
    Math.min(84, 50 + drift + contrarianWeight),
  );

  return {
    noPercentage: 100 - yesPercentage,
    yesPercentage,
  };
}

export function formatDateTime(value: Date | string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function normalizeAssetSymbol(asset: string) {
  return asset.trim().toUpperCase();
}

export function normalizeStatusFilter(
  input: string | null | undefined,
): MarketStatusFilter {
  if (input === "closing-soon" || input === "resolved") {
    return input;
  }

  return "open";
}
