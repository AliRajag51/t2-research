import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "@/env";
import { bridgeRequest } from "@/server/wordpress/bridge";
import { storeGet } from "@/server/wordpress/store-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* An operator's connection check, called by hand with the bridge key:
     curl -H "x-nvm-bridge-key: <key>" http://localhost:3000/api/integration-health
   Read-only: one bridge health call and one one-product Store API read.
   Nothing polls this route. Upstream error text is never returned. */

const backendHealth = z.object({
  ok: z.literal(true),
  core_version: z.string().min(1).max(64),
  site_plugin_version: z.string().min(1).max(64).nullable(),
  woocommerce_version: z.string().min(1).max(64).nullable(),
  production_ready: z.boolean(),
  traffic_owner: z.enum(["wordpress", "nextjs"]),
  require_account: z.boolean(),
  cart_return_version: z.number().int().nonnegative(),
});

const productProbe = z.array(z.object({ id: z.number(), extensions: z.record(z.unknown()).optional() }));

const headers = { "Cache-Control": "private, no-store" };

function authorized(request: Request) {
  const key = env.NVM_BRIDGE_KEY;
  if (!key) return false;
  const a = Buffer.from(request.headers.get("x-nvm-bridge-key") ?? "");
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!env.NVM_BRIDGE_KEY) {
    return NextResponse.json({ error: "NVM_BRIDGE_KEY is not set on this deployment." }, { status: 503, headers });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  }
  if (!env.WOOCOMMERCE_URL) {
    return NextResponse.json({ error: "WordPress is not configured on this deployment." }, { status: 503, headers });
  }

  const started = Date.now();
  const [bridge, store] = await Promise.allSettled([
    bridgeRequest("health", {}, (value) => backendHealth.parse(value)),
    storeGet("products", { per_page: 1, _fields: "id,extensions" }),
  ]);

  let catalogue: Record<string, unknown> = { ok: false, error: "Store API could not be read." };
  if (store.status === "fulfilled") {
    const parsed = productProbe.safeParse(store.value.data);
    if (parsed.success) {
      const ee = parsed.data[0]?.extensions?.ee as Record<string, unknown> | undefined;
      catalogue = {
        ok: true,
        total_products: Number(store.value.headers.get("x-wp-total") ?? 0),
        product_contract: ee ? { present: true, projection: ee.projection ?? null } : { present: false },
      };
    }
  }

  const backend = bridge.status === "fulfilled" ? bridge.value : { ok: false, error: "WordPress bridge health could not be verified." };
  const ok = bridge.status === "fulfilled" && catalogue.ok === true;

  return NextResponse.json(
    { schema: 1, ok, checked_in_ms: Date.now() - started, backend, catalogue },
    { status: ok ? 200 : 503, headers },
  );
}
