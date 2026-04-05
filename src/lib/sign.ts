import bs58 from "bs58";
import nacl from "tweetnacl";

type Primitive = boolean | number | string | null;
export type PacificaJsonValue =
  | Primitive
  | PacificaJsonValue[]
  | { [key: string]: PacificaJsonValue };

export type PacificaPayloadData = Record<string, PacificaJsonValue>;
export type PacificaPrivateKeyInput = ArrayBuffer | Uint8Array | string;

export type PacificaSignablePayload<T extends PacificaPayloadData> = {
  data: T;
  expiry_window?: number;
  timestamp?: number;
  type: string;
};

export type PacificaSignedPayload<T extends PacificaPayloadData> = T & {
  account: string;
  agent_wallet: string | null;
  expiry_window: number;
  signature: string;
  timestamp: number;
};

export type PacificaPreparedPayload<T extends PacificaPayloadData> = {
  compactPayload: string;
  payload: PacificaSignablePayload<T> & {
    expiry_window: number;
    timestamp: number;
  };
};

export type PacificaDetachedSigner = (message: Uint8Array) => Promise<string | Uint8Array>;

type PacificaSigningContext = {
  account?: string;
  agentWallet?: string | null;
  privateKey: PacificaPrivateKeyInput;
};

type PacificaSigningOptions = Omit<PacificaSigningContext, "privateKey">;

function isPlainObject(value: unknown): value is Record<string, PacificaJsonValue> {
  return Boolean(value) && Object.getPrototypeOf(value) === Object.prototype;
}

function decodeStringKey(input: string) {
  const trimmed = input.trim();

  if (trimmed.startsWith("0x")) {
    return Uint8Array.from(Buffer.from(trimmed.slice(2), "hex"));
  }

  try {
    return bs58.decode(trimmed);
  } catch {
    return Uint8Array.from(Buffer.from(trimmed, "base64"));
  }
}

function normalizePrivateKey(privateKey: PacificaPrivateKeyInput) {
  if (privateKey instanceof Uint8Array) {
    return privateKey;
  }

  if (privateKey instanceof ArrayBuffer) {
    return new Uint8Array(privateKey);
  }

  return decodeStringKey(privateKey);
}

function getKeyPair(privateKey: PacificaPrivateKeyInput) {
  const bytes = normalizePrivateKey(privateKey);

  if (bytes.length === 32) {
    return nacl.sign.keyPair.fromSeed(bytes);
  }

  if (bytes.length === 64) {
    return nacl.sign.keyPair.fromSecretKey(bytes);
  }

  throw new Error(
    "Ed25519 private key must be a 32-byte seed or 64-byte secret key.",
  );
}

export function sortPacificaKeys<T extends PacificaJsonValue>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((entry) => sortPacificaKeys(entry)) as T;
  }

  if (isPlainObject(value)) {
    const sorted = Object.keys(value)
      .sort()
      .reduce<Record<string, PacificaJsonValue>>((accumulator, key) => {
        accumulator[key] = sortPacificaKeys(value[key]);
        return accumulator;
      }, {});

    return sorted as T;
  }

  return value;
}

export function compactPacificaPayload<T extends PacificaPayloadData>(
  payload: PacificaSignablePayload<T>,
) {
  return JSON.stringify(sortPacificaKeys(payload));
}

export function preparePacificaPayload<T extends PacificaPayloadData>(
  payload: PacificaSignablePayload<T>,
): PacificaPreparedPayload<T> {
  const preparedPayload = {
    data: payload.data,
    expiry_window: payload.expiry_window ?? 30_000,
    timestamp: payload.timestamp ?? Date.now(),
    type: payload.type,
  };

  return {
    compactPayload: compactPacificaPayload(preparedPayload),
    payload: preparedPayload,
  };
}

export function runSortOrderSelfTest() {
  const input: PacificaJsonValue = {
    z: 1,
    a: {
      b: 2,
      a: 1,
    },
    list: [
      { d: 4, c: 3 },
      { b: 2, a: 1 },
    ],
  };

  const expected =
    '{"a":{"a":1,"b":2},"list":[{"c":3,"d":4},{"a":1,"b":2}],"z":1}';
  const result = JSON.stringify(sortPacificaKeys(input));

  if (result !== expected) {
    throw new Error(
      `Recursive Pacifica sort order failed.\nExpected: ${expected}\nReceived: ${result}`,
    );
  }

  return true;
}

export function signPacificaPayload<T extends PacificaPayloadData>(
  payload: PacificaSignablePayload<T>,
  privateKey: PacificaPrivateKeyInput,
  options?: PacificaSigningOptions,
): PacificaSignedPayload<T>;
export function signPacificaPayload<T extends PacificaPayloadData>(
  payload: PacificaSignablePayload<T>,
  context: PacificaSigningContext,
): PacificaSignedPayload<T>;
export function signPacificaPayload<T extends PacificaPayloadData>(
  payload: PacificaSignablePayload<T>,
  privateKeyOrContext: PacificaPrivateKeyInput | PacificaSigningContext,
  options: PacificaSigningOptions = {},
): PacificaSignedPayload<T> {
  const context =
    typeof privateKeyOrContext === "object" &&
    privateKeyOrContext !== null &&
    "privateKey" in privateKeyOrContext
      ? privateKeyOrContext
      : { privateKey: privateKeyOrContext, ...options };

  const keyPair = getKeyPair(context.privateKey);
  const account = context.account ?? bs58.encode(keyPair.publicKey);
  const { compactPayload, payload: preparedPayload } = preparePacificaPayload(payload);
  const signature = bs58.encode(
    nacl.sign.detached(new TextEncoder().encode(compactPayload), keyPair.secretKey),
  );

  return {
    account,
    agent_wallet: context.agentWallet ?? null,
    signature,
    timestamp: preparedPayload.timestamp,
    expiry_window: preparedPayload.expiry_window,
    ...preparedPayload.data,
  };
}

export async function signPacificaPayloadWithSigner<T extends PacificaPayloadData>(
  payload: PacificaSignablePayload<T>,
  context: {
    account: string;
    agentWallet?: string | null;
    sign: PacificaDetachedSigner;
  },
): Promise<PacificaSignedPayload<T>> {
  const { compactPayload, payload: preparedPayload } = preparePacificaPayload(payload);
  const signature = await context.sign(new TextEncoder().encode(compactPayload));

  return {
    account: context.account,
    agent_wallet: context.agentWallet ?? null,
    signature:
      typeof signature === "string" ? signature : bs58.encode(signature),
    timestamp: preparedPayload.timestamp,
    expiry_window: preparedPayload.expiry_window,
    ...preparedPayload.data,
  };
}
