import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapStoreCart, storeErrorMessage } from "../src/lib/cart-mapping.ts";

const BASE = "https://likely-darkred-hornet-34.hostingersite.com";
// Real Store API cart from staging: 2 × GHK-Cu 50mg (variation 14), flat-rate shipping.
const sample: unknown = JSON.parse(
  readFileSync(new URL("./fixtures/store-cart.json", import.meta.url), "utf8"),
);

test("maps WooCommerce lines and totals without computing anything", () => {
  const cart = mapStoreCart(sample, BASE);
  assert.equal(cart.items.length, 1);
  const line = cart.items[0]!;
  assert.equal(line.id, "14");
  assert.equal(line.name, "GHK-Cu");
  assert.equal(line.slug, "ghk-cu");
  assert.equal(line.variantLabel, "50mg");
  assert.equal(line.quantity, 2);
  assert.equal(line.price, 55);
  assert.equal(line.lineTotal, 110);
  assert.equal(line.maxQuantity, null);
  assert.ok(line.image?.endsWith("/wp-content/uploads/2026/12/ghk-cu-50mg.webp"));
  assert.deepEqual(
    [cart.itemCount, cart.subtotal, cart.shipping, cart.discount, cart.tax, cart.total],
    [2, 110, 10, 0, 0, 120],
  );
});

test("rejects foreign images and malformed carts", () => {
  const tampered = structuredClone(sample) as { items: { images: { src: string }[] }[] };
  tampered.items[0]!.images[0]!.src = "https://evil.example/x.webp";
  assert.equal(mapStoreCart(tampered, BASE).items[0]!.image, undefined);
  assert.throws(() => mapStoreCart({ items: "nope" }, BASE));
});

test("error messages are plain text with a safe fallback", () => {
  assert.equal(
    storeErrorMessage({ code: "x", message: "<b>Out of stock</b> &amp; gone" }),
    "Out of stock & gone",
  );
  assert.equal(storeErrorMessage(null), "The cart could not be updated. Please try again.");
});

test("exposes WooCommerce shipping choices and payment gateways", () => {
  const cart = mapStoreCart(sample, BASE);
  assert.deepEqual(
    cart.shippingOptions.map((o) => [o.packageId, o.rateId, o.price, o.selected]),
    [[0, "flat_rate:1", 10, true]],
  );
  assert.ok(Array.isArray(cart.paymentMethods));
  const odd = structuredClone(sample) as { payment_methods: string[] };
  odd.payment_methods = ["cod", "<script>"];
  assert.deepEqual(mapStoreCart(odd, BASE).paymentMethods, ["cod"]);
});

test("exposes applied coupons with WooCommerce's discount", () => {
  assert.deepEqual(mapStoreCart(sample, BASE).coupons, []);
  const withCoupon = structuredClone(sample) as Record<string, unknown>;
  withCoupon.coupons = [{ code: "welcome10", totals: { total_discount: "400", currency_minor_unit: 2 } }];
  assert.deepEqual(mapStoreCart(withCoupon, BASE).coupons, [{ code: "welcome10", discount: 4 }]);
});
