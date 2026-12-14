import { test } from "node:test";
import assert from "node:assert/strict";
import {
  internalHost,
  safeStorefrontPath,
  wordPressStoreUrl,
  wordPressUploadUrl,
} from "../src/lib/wp-urls.ts";

const STORE = "https://shop.example.com";

test("internalHost accepts only loopback and single-label hosts", () => {
  assert.equal(internalHost("localhost"), true);
  assert.equal(internalHost("wordpress"), true);
  assert.equal(internalHost("shop.example.com"), false);
});

test("wordPressStoreUrl keeps same-host HTTPS URLs only", () => {
  assert.equal(wordPressStoreUrl(`${STORE}/checkout/?x=1`, STORE), `${STORE}/checkout/?x=1`);
  assert.equal(wordPressStoreUrl("https://evil.example.net/checkout", STORE), undefined);
  assert.equal(wordPressStoreUrl("http://shop.example.com/checkout", STORE), undefined);
  assert.equal(wordPressStoreUrl("https://user:pass@shop.example.com/", STORE), undefined);
  assert.equal(wordPressStoreUrl("not a url", STORE), undefined);
  assert.equal(wordPressStoreUrl(undefined, STORE), undefined);
});

test("wordPressStoreUrl allows plain HTTP only between internal hosts", () => {
  assert.equal(wordPressStoreUrl("http://wordpress/checkout", "http://wordpress"), "http://wordpress/checkout");
});

test("wordPressUploadUrl accepts only the store's uploads directory", () => {
  const img = `${STORE}/wp-content/uploads/2026/12/bpc-157.webp`;
  assert.equal(wordPressUploadUrl(img, STORE), img);
  assert.equal(wordPressUploadUrl(`${STORE}/wp-admin/x.png`, STORE), "");
  assert.equal(wordPressUploadUrl("https://cdn.other.com/wp-content/uploads/a.webp", STORE), "");
});

test("safeStorefrontPath blocks open redirects", () => {
  assert.equal(safeStorefrontPath("/account/orders", "/"), "/account/orders");
  assert.equal(safeStorefrontPath("//evil.com", "/"), "/");
  assert.equal(safeStorefrontPath("https://evil.com", "/"), "/");
  assert.equal(safeStorefrontPath("/\\evil.com", "/"), "/");
  assert.equal(safeStorefrontPath(["/cart", "/x"], "/"), "/cart");
  assert.equal(safeStorefrontPath(undefined, "/shop"), "/shop");
});
