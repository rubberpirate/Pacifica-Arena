import assert from "node:assert/strict";
import test from "node:test";
import bs58 from "bs58";
import nacl from "tweetnacl";
import {
  compactPacificaPayload,
  runSortOrderSelfTest,
  signPacificaPayload,
} from "./sign";

test("runSortOrderSelfTest validates recursive alphabetical ordering", () => {
  assert.equal(runSortOrderSelfTest(), true);
});

test("signPacificaPayload compacts, signs, and flattens the payload", () => {
  const seed = new Uint8Array(32).fill(7);
  const timestamp = 1_716_200_000_000;
  const compact = compactPacificaPayload({
    data: {
      max_fee_rate: "0.001",
      builder_code: "ARENA01",
    },
    expiry_window: 5_000,
    timestamp,
    type: "approve_builder_code",
  });

  assert.equal(
    compact,
    '{"data":{"builder_code":"ARENA01","max_fee_rate":"0.001"},"expiry_window":5000,"timestamp":1716200000000,"type":"approve_builder_code"}',
  );

  const signed = signPacificaPayload(
    {
      data: {
        max_fee_rate: "0.001",
        builder_code: "ARENA01",
      },
      expiry_window: 5_000,
      timestamp,
      type: "approve_builder_code",
    },
    seed,
  );

  const keyPair = nacl.sign.keyPair.fromSeed(seed);
  const verified = nacl.sign.detached.verify(
    new TextEncoder().encode(compact),
    bs58.decode(signed.signature),
    keyPair.publicKey,
  );

  assert.equal(signed.account, bs58.encode(keyPair.publicKey));
  assert.equal(signed.agent_wallet, null);
  assert.equal(signed.builder_code, "ARENA01");
  assert.equal(signed.max_fee_rate, "0.001");
  assert.equal(signed.timestamp, timestamp);
  assert.equal(verified, true);
});
