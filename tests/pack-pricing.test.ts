import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  getDiscountPercent,
  getPackTier,
  getPackTotal,
  getPackUnitPrice,
} from "../src/data/product-detail-config.ts";
import { mapStoreCart } from "../src/lib/cart-mapping.ts";

// Same tiers as integrations/wordpress/t2-pack-discounts (PHP): keep in step.
test("tiers follow the line quantity", () => {
  const expected: Record<number, number> = { 1: 0, 2: 5, 3: 10, 4: 10, 5: 15, 9: 15, 10: 20, 25: 20 };
  for (const [quantity, percent] of Object.entries(expected)) {
    assert.equal(getDiscountPercent(Number(quantity)), percent, `quantity ${quantity}`);
  }
  assert.equal(getPackTier(1), undefined);
  assert.equal(getPackTier(4)?.quantity, 3);
  assert.equal(getPackTier(12)?.quantity, 10);
});

test("unit prices round to whole cents like the plugin", () => {
  assert.equal(getPackUnitPrice(55, 1), 55);
  assert.equal(getPackUnitPrice(55, 2), 52.25);
  assert.equal(getPackUnitPrice(55, 3), 49.5);
  assert.equal(getPackUnitPrice(55, 5), 46.75);
  assert.equal(getPackUnitPrice(95, 10), 76);
  // 49.99 × 0.95 = 47.4905 → 47.49 (integer cents, no float drift)
  assert.equal(getPackUnitPrice(49.99, 2), 47.49);
  assert.equal(getPackTotal(55, 4), 198);
  assert.equal(getPackTotal(49.99, 2), 94.98);
});

test("cart savings come from WooCommerce's regular vs charged price", () => {
  const sample = JSON.parse(
    readFileSync(new URL("./fixtures/store-cart.json", import.meta.url), "utf8"),
  );
  assert.equal(mapStoreCart(sample, "https://example.com").savings, 0);

  // The same cart as WooCommerce returns it with the 2-vial tier applied (55.00 → 52.25).
  const item = sample.items[0];
  item.prices.regular_price = "5500";
  item.prices.price = "5225";
  assert.equal(mapStoreCart(sample, "https://example.com").savings, 5.5);
});
