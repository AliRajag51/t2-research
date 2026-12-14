import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createDeliveryDeduper, verifyWebhookSignature, webhookAction } from "../src/lib/webhook.ts";

const secret = "test-secret-0123456789";
const body = Buffer.from(JSON.stringify({ id: 13, key: "ghk-cu", reason: "save" }));
const sign = (b: Buffer, s = secret) => createHmac("sha256", s).update(b).digest("base64");

test("accepts a correct signature", () => {
  assert.equal(verifyWebhookSignature(body, sign(body), secret), true);
});

test("rejects wrong secret, tampered body, missing or malformed header", () => {
  assert.equal(verifyWebhookSignature(body, sign(body, "other-secret-000000"), secret), false);
  assert.equal(verifyWebhookSignature(Buffer.from(body.toString() + " "), sign(body), secret), false);
  assert.equal(verifyWebhookSignature(body, null, secret), false);
  assert.equal(verifyWebhookSignature(body, "not base64!!", secret), false);
  assert.equal(verifyWebhookSignature(body, sign(body).replace(/=+$/, ""), secret), false);
  assert.equal(verifyWebhookSignature(body, sign(body), ""), false);
});

test("only product/catalogue topics revalidate", () => {
  for (const t of ["ee.product", "ee.catalog", "product.updated", "product.deleted"])
    assert.equal(webhookAction(t), "revalidate-catalog");
  for (const t of ["ee.reviews", "ee.content", "order.created", null])
    assert.equal(webhookAction(t), "ignore");
});

test("deduper flags repeats and forgets after the TTL", () => {
  const dup = createDeliveryDeduper(10, 1000);
  assert.equal(dup("a", 0), false);
  assert.equal(dup("a", 500), true);
  assert.equal(dup("a", 2000), false);
  assert.equal(dup(null, 0), false);
});
