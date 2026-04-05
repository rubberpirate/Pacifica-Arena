export const PACIFICA_MAINNET_API_URL = "https://api.pacifica.fi/api/v1";
export const PACIFICA_TESTNET_API_URL = "https://test-api.pacifica.fi/api/v1";
export const PACIFICA_MAINNET_WS_URL = "wss://ws.pacifica.fi/ws";
export const PACIFICA_TESTNET_WS_URL = "wss://test-ws.pacifica.fi/ws";

export type PacificaEnvelope<T> = {
  success?: boolean;
  data?: T;
  error?: string | null;
  code?: number | null;
  has_more?: boolean;
};

export type PacificaRequestOptions = {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  preferTestnet?: boolean;
  wsUrl?: string;
};

type PacificaPriceRecord = {
  symbol: string;
  mark: string;
  funding: string;
  timestamp: number;
  [key: string]: unknown;
};

export type PacificaMarkPrice = {
  funding_rate: string;
  mark_price: string;
  symbol: string;
  timestamp: number;
};

export type PacificaTrade = Record<string, unknown>;
export type BuilderLeaderboardEntry = Record<string, unknown>;
export type PacificaAccountInfo = Record<string, unknown>;
export type PacificaMarketOrderSide = "bid" | "ask";
export type PacificaCreateMarketOrderData = {
  amount: string;
  builder_code?: string;
  client_order_id: string;
  reduce_only: boolean;
  side: PacificaMarketOrderSide;
  slippage_percent: string;
  symbol: string;
};

export function resolvePacificaApiUrl(
  options: Pick<PacificaRequestOptions, "baseUrl" | "preferTestnet"> = {},
) {
  if (options.baseUrl) {
    return options.baseUrl;
  }

  if (process.env.PACIFICA_API_URL) {
    return process.env.PACIFICA_API_URL;
  }

  return options.preferTestnet
    ? PACIFICA_TESTNET_API_URL
    : PACIFICA_MAINNET_API_URL;
}

export function resolvePacificaWsUrl(
  options: Pick<PacificaRequestOptions, "preferTestnet" | "wsUrl"> = {},
) {
  const configuredUrl =
    options.wsUrl ??
    process.env.PACIFICA_WS_URL ??
    (options.preferTestnet ? PACIFICA_TESTNET_WS_URL : PACIFICA_MAINNET_WS_URL);

  if (configuredUrl.endsWith("/ws")) {
    return configuredUrl;
  }

  if (configuredUrl.startsWith("ws://") || configuredUrl.startsWith("wss://")) {
    return `${configuredUrl.replace(/\/+$/, "")}/ws`;
  }

  if (options.wsUrl) {
    return options.wsUrl;
  }

  if (process.env.PACIFICA_WS_URL) {
    return process.env.PACIFICA_WS_URL;
  }

  return options.preferTestnet
    ? PACIFICA_TESTNET_WS_URL
    : PACIFICA_MAINNET_WS_URL;
}

function unwrapPacificaResponse<T>(payload: PacificaEnvelope<T> | T): T {
  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    "data" in payload
  ) {
    const envelope = payload as PacificaEnvelope<T>;

    if (envelope.success === false) {
      throw new Error(
        envelope.error ?? "Pacifica returned an unsuccessful response.",
      );
    }

    return (envelope.data ?? []) as T;
  }

  return payload as T;
}

async function pacificaFetch<T>(
  path: string,
  init?: RequestInit,
  options: PacificaRequestOptions = {},
): Promise<T> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = resolvePacificaApiUrl(options);
  const response = await fetchImpl(`${baseUrl}${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as PacificaEnvelope<T> | T) : null;

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload
        ? ((payload as PacificaEnvelope<T>).error ?? response.statusText)
        : response.statusText;

    throw new Error(`Pacifica API ${response.status}: ${message}`);
  }

  return unwrapPacificaResponse(payload as PacificaEnvelope<T> | T);
}

function toMarkPrice(record: PacificaPriceRecord): PacificaMarkPrice {
  return {
    funding_rate: record.funding,
    mark_price: record.mark,
    symbol: record.symbol,
    timestamp: record.timestamp,
  };
}

export async function getMarkPrices(
  options: PacificaRequestOptions & { symbols?: string[] } = {},
): Promise<PacificaMarkPrice[]> {
  const searchParams = new URLSearchParams();

  if (options.symbols?.length) {
    searchParams.set("symbols", options.symbols.join(","));
  }

  const query = searchParams.size ? `?${searchParams.toString()}` : "";
  const data = await pacificaFetch<PacificaPriceRecord[]>(
    `/info/prices${query}`,
    undefined,
    options,
  );
  const normalizedSymbols = options.symbols?.map((symbol) => symbol.toUpperCase());
  const filtered = normalizedSymbols?.length
    ? data.filter((record) => normalizedSymbols.includes(record.symbol.toUpperCase()))
    : data;

  return filtered.map(toMarkPrice);
}

export async function getMarkPrice(
  symbol: string,
  options: PacificaRequestOptions = {},
) {
  const prices = await getMarkPrices({ ...options, symbols: [symbol] });
  return prices.find((price) => price.symbol === symbol) ?? null;
}

export async function getTradeHistory(
  account: string,
  builderCode?: string,
  options: PacificaRequestOptions = {},
): Promise<PacificaTrade[]> {
  const params = new URLSearchParams({ account });

  if (builderCode) {
    params.set("builder_code", builderCode);
  }

  return pacificaFetch<PacificaTrade[]>(
    `/trades/history?${params.toString()}`,
    undefined,
    options,
  );
}

export async function getAccountInfo(
  account: string,
  options: PacificaRequestOptions = {},
): Promise<PacificaAccountInfo> {
  return pacificaFetch<PacificaAccountInfo>(
    `/account?account=${encodeURIComponent(account)}`,
    undefined,
    options,
  );
}

export async function getBuilderLeaderboard(
  builderCode: string,
  options: PacificaRequestOptions = {},
): Promise<BuilderLeaderboardEntry[]> {
  return pacificaFetch<BuilderLeaderboardEntry[]>(
    `/leaderboard/builder_code?builder_code=${encodeURIComponent(builderCode)}`,
    undefined,
    options,
  );
}

export async function postSigned<T = unknown>(
  path: string,
  signedPayload: Record<string, unknown>,
  options: PacificaRequestOptions = {},
) {
  return pacificaFetch<T>(
    path,
    {
      method: "POST",
      body: JSON.stringify(signedPayload),
    },
    options,
  );
}

export async function createPacificaMarketOrder<T = unknown>(
  signedPayload: Record<string, unknown>,
  options: PacificaRequestOptions = {},
) {
  return postSigned<T>("/orders/create_market", signedPayload, options);
}

type PacificaSocketEventMap = {
  close: () => void;
  error: (event: Event) => void;
  mark_price: (payload: PacificaMarkPrice) => void;
  open: () => void;
  raw: (payload: unknown) => void;
};

type PacificaSocketEvent = keyof PacificaSocketEventMap;

export class PacificaWebSocket {
  private ws: WebSocket | null = null;
  private readonly url: string;
  private readonly listeners: {
    [EventName in PacificaSocketEvent]: Set<PacificaSocketEventMap[EventName]>;
  } = {
    close: new Set(),
    error: new Set(),
    mark_price: new Set(),
    open: new Set(),
    raw: new Set(),
  };
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private shouldReconnect = true;
  private subscribedToMarkPrices = false;

  constructor(options: Pick<PacificaRequestOptions, "preferTestnet" | "wsUrl"> = {}) {
    this.url = resolvePacificaWsUrl(options);
  }

  on<EventName extends PacificaSocketEvent>(
    event: EventName,
    callback: PacificaSocketEventMap[EventName],
  ) {
    this.listeners[event].add(callback);
    return () => this.off(event, callback);
  }

  off<EventName extends PacificaSocketEvent>(
    event: EventName,
    callback: PacificaSocketEventMap[EventName],
  ) {
    this.listeners[event].delete(callback);
  }

  connect() {
    if (typeof WebSocket === "undefined") {
      throw new Error(
        "PacificaWebSocket requires a runtime with WebSocket support.",
      );
    }

    if (
      this.ws &&
      (this.ws.readyState === WebSocket.CONNECTING ||
        this.ws.readyState === WebSocket.OPEN)
    ) {
      return;
    }

    this.shouldReconnect = true;
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.emit("open");
      this.startHeartbeat();

      if (this.subscribedToMarkPrices) {
        this.sendMarkPriceSubscription();
      }
    };

    this.ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data as string) as {
          channel?: string;
          data?:
            | PacificaPriceRecord[]
            | PacificaPriceRecord
            | Record<string, unknown>;
        };

        this.emit("raw", payload);

        if (payload.channel === "prices" && payload.data) {
          const records = Array.isArray(payload.data)
            ? payload.data
            : [payload.data];

          for (const record of records) {
            if ("symbol" in record && "mark" in record && "funding" in record) {
              this.emit("mark_price", toMarkPrice(record as PacificaPriceRecord));
            }
          }
        }
      } catch {
        return;
      }
    };

    this.ws.onerror = (event) => {
      this.emit("error", event);
    };

    this.ws.onclose = () => {
      this.stopHeartbeat();
      this.emit("close");

      if (this.shouldReconnect) {
        this.scheduleReconnect();
      }
    };
  }

  disconnect() {
    this.shouldReconnect = false;
    this.stopHeartbeat();

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.ws?.close();
    this.ws = null;
  }

  subscribeMarkPrices() {
    this.subscribedToMarkPrices = true;

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendMarkPriceSubscription();
    }
  }

  private emit<EventName extends PacificaSocketEvent>(
    event: EventName,
    payload?: Parameters<PacificaSocketEventMap[EventName]>[0],
  ) {
    for (const callback of this.listeners[event]) {
      if (payload === undefined) {
        (callback as () => void)();
      } else {
        (callback as (value: typeof payload) => void)(payload);
      }
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= 5) {
      return;
    }

    this.reconnectAttempts += 1;
    const delay = 1000 * 2 ** (this.reconnectAttempts - 1);

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  private sendMarkPriceSubscription() {
    this.ws?.send(
      JSON.stringify({
        method: "subscribe",
        params: {
          source: "prices",
        },
      }),
    );
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ method: "ping" }));
      }
    }, 30_000);
  }

  private stopHeartbeat() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
