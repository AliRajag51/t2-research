import "server-only";
import { revalidateTag } from "next/cache";
import { env } from "@/env";
import { CATALOG_TAG } from "@/server/catalog";
import {
  WEBHOOK_MAX_BYTES,
  createDeliveryDeduper,
  verifyWebhookSignature,
  webhookAction,
} from "@/lib/webhook";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const isDuplicate = createDeliveryDeduper();

function reply(status: number, body?: Record<string, unknown>) {
  return body
    ? Response.json(body, { status, headers: NO_STORE })
    : new Response(null, { status, headers: NO_STORE });
}

async function readBounded(request: Request): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > WEBHOOK_MAX_BYTES) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > WEBHOOK_MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/**
 * Catalogue update webhooks from WordPress (Elite Edge Commerce ee.* events and/or
 * WooCommerce native product.* webhooks). A verified product/catalogue event drops the
 * cached catalogue so the next request refetches it from the Store API.
 */
export async function POST(request: Request) {
  const secret = env.WOOCOMMERCE_WEBHOOK_SECRET;
  if (!secret) return reply(503, { ok: false, error: "webhooks_not_configured" });

  const raw = await readBounded(request);
  if (!raw) return reply(413, { ok: false, error: "payload_too_large" });

  const topic = request.headers.get("x-wc-webhook-topic");

  // WooCommerce sends an unsigned "webhook_id=N" ping when a native webhook is saved.
  if (!topic && /^webhook_id=\d+$/.test(Buffer.from(raw).toString("utf8"))) {
    return reply(200, { ok: true, ping: true });
  }

  if (!verifyWebhookSignature(raw, request.headers.get("x-wc-webhook-signature"), secret)) {
    return reply(401, { ok: false, error: "invalid_signature" });
  }

  if (isDuplicate(request.headers.get("x-wc-webhook-delivery-id"))) {
    return reply(200, { ok: true, duplicate: true });
  }

  if (webhookAction(topic) === "revalidate-catalog") {
    revalidateTag(CATALOG_TAG);
    return reply(200, { ok: true, revalidated: [CATALOG_TAG] });
  }

  return reply(204);
}
