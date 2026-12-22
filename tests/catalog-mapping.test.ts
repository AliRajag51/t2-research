import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapCatalogPage, plainText, decodeEntities, NO_BUNDLE_CATEGORY } from "../src/lib/catalog-mapping.ts";

const BASE = "https://likely-darkred-hornet-34.hostingersite.com";
// Real Store API response from staging (products 12 BPC-157 simple, 13 GHK-Cu variable).
const sample: unknown[] = JSON.parse(
  readFileSync(new URL("./fixtures/store-products.json", import.meta.url), "utf8"),
);

test("maps a variable product from the ee contract variations", () => {
  const { products, skipped } = mapCatalogPage(sample, BASE);
  assert.equal(skipped.length, 0);
  const ghk = products.find((p) => p.slug === "ghk-cu");
  assert.ok(ghk);
  assert.equal(ghk.name, "GHK-Cu");
  assert.equal(ghk.category, "Research Peptides");
  assert.deepEqual(
    ghk.variants.map((v) => [v.id, v.label, v.price, v.inStock]),
    [
      ["14", "50mg", 55, true],
      ["15", "100mg", 95, true],
    ],
  );
  assert.ok(ghk.variants[1]?.image?.endsWith("/wp-content/uploads/2026/12/ghk-cu-100mg.webp"));
});

test("maps a simple product to one variant keyed by product id", () => {
  const { products } = mapCatalogPage(sample, BASE);
  const bpc = products.find((p) => p.slug === "bpc-157");
  assert.ok(bpc);
  assert.equal(bpc.variants.length, 1);
  assert.equal(bpc.variants[0]?.id, "12");
  assert.equal(bpc.variants[0]?.label, "10mg");
  assert.equal(bpc.variants[0]?.price, 45);
});

test("Research Supplies products are not bundle-eligible; others are", () => {
  const { products } = mapCatalogPage(sample, BASE);
  assert.ok(products.length > 0);
  for (const p of products) assert.equal(p.bundleEligible, true);

  const raw = structuredClone(sample[0]) as { categories: { id: number; name: string; slug: string }[] };
  raw.categories = [{ id: 99, name: "Research Supplies", slug: NO_BUNDLE_CATEGORY }];
  const { products: supplies, skipped } = mapCatalogPage([raw], BASE);
  assert.equal(skipped.length, 0);
  assert.equal(supplies[0]?.bundleEligible, false);
  assert.equal(supplies[0]?.category, "Research Supplies");
});

test("drops images that are not on the WordPress uploads path", () => {
  const tampered = structuredClone(sample) as { images: { src: string }[] }[];
  tampered[1]!.images[0]!.src = "https://evil.example/x.webp";
  const { products } = mapCatalogPage(tampered, BASE);
  const bpc = products.find((p) => p.slug === "bpc-157");
  assert.equal(bpc?.image, undefined);
});

test("skips invalid items and non-array payloads instead of throwing", () => {
  assert.equal(mapCatalogPage({ code: "x" }, BASE).products.length, 0);
  const r = mapCatalogPage([{ id: 99 }, sample[0]], BASE);
  assert.equal(r.products.length, 1);
  assert.equal(r.skipped[0]?.id, 99);
});

test("text helpers strip markup and decode entities", () => {
  assert.equal(decodeEntities("A &amp; B &#8211; C"), "A & B – C");
  assert.equal(plainText("<p>Hello <strong>lab</strong></p>"), "Hello lab");
});
