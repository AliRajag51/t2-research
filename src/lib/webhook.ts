import { createHmac, timingSafeEqual } from "node:crypto";

/** Largest webhook body we accept (Elite Edge sends a few hundred bytes). */
export const WEBHOOK_MAX_BYTES = 1024 * 1024;

/**
 * Verifies `x-wc-webhook-signature`: base64(HMAC-SHA256(rawBody, secret)).
 * Same scheme for WooCommerce native webhooks and Elite Edge Commerce's ee.* events.
 * The header must be canonical base64 of exactly 32 bytes; comparison is constant-time.
 */
export function verifyWebhookSignature(
  rawBody: Uint8Array,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature || !secret) return false;
  const given = Buffer.from(signature, "base64");
  if (given.length !== 32 || given.toString("base64") !== signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  return timingSafeEqual(given, expected);
}

export type WebhookAction = "revalidate-catalog" | "ignore";

/**
 * Which topics change the public catalogue. Everything else is acknowledged and ignored:
 * reviews/content features are not used by this storefront (owner decision 2026-12-14).
 */
export function webhookAction(topic: string | null): WebhookAction {
  switch (topic) {
    case "ee.product":
    case "ee.catalog":
    case "product.created":
    case "product.updated":
    case "product.deleted":
    case "product.restored":
      return "revalidate-catalog";
    default:
      return "ignore";
  }
}

/** Bounded in-memory replay guard for delivery ids (per server instance; best effort). */
export function createDeliveryDeduper(max = 500, ttlMs = 10 * 60 * 1000) {
  const seen = new Map<string, number>();
  return function isDuplicate(id: string | null, now = Date.now()): boolean {
    if (!id) return false;
    for (const [key, at] of seen) {
      if (now - at > ttlMs || seen.size > max) seen.delete(key);
      else break;
    }
    if (seen.has(id)) return true;
    seen.set(id, now);
    return false;
  };
}
