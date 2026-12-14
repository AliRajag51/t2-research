import { test } from "node:test";
import assert from "node:assert/strict";
import { seal, unseal } from "../src/lib/seal.ts";

const key = "k".repeat(44);

test("round-trips a value and hides it", () => {
  const sealed = seal("cart-token-value", key);
  assert.equal(sealed.includes("cart-token-value"), false);
  assert.equal(unseal(sealed, key), "cart-token-value");
  assert.notEqual(seal("same", key), seal("same", key)); // random IV
});

test("rejects tampering, wrong key and junk", () => {
  const sealed = seal("value", key);
  const parts = sealed.split(".");
  const flipped = parts[2]!.startsWith("A") ? `B${parts[2]!.slice(1)}` : `A${parts[2]!.slice(1)}`;
  assert.equal(unseal([parts[0], parts[1], flipped, parts[3]].join("."), key), null);
  assert.equal(unseal(sealed, "x".repeat(44)), null);
  assert.equal(unseal("v1.a.b", key), null);
  assert.equal(unseal(`${sealed}.extra`, key), null);
  assert.equal(unseal(undefined, key), null);
  assert.equal(unseal("x".repeat(5000), key), null);
});
