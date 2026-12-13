import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";
import { env } from "@/env";
import { decodeEntities } from "@/lib/catalog-mapping";
import { seal, unseal } from "@/lib/seal";
import { storeUrl } from "@/server/wordpress/store-api";

/* The order-confirmation page reads the order WooCommerce just created.
   Right after checkout the order id, key and billing email are sealed into the
   short-lived HttpOnly cookie `t2_order`; the Store API's order endpoint only
   answers with all three, so nobody can read another customer's order. */

const ORDER_COOKIE = "t2_order";
const ORDER_COOKIE_MAX_AGE = 60 * 60; // 1 hour

const reference = z.object({
  id: z.number().int().positive(),
  key: z.string().regex(/^wc_order_[A-Za-z0-9]+$/),
  email: z.string().email(),
  number: z.string().max(40),
});
type OrderReference = z.infer<typeof reference>;

export async function rememberOrder(ref: OrderReference) {
  if (!env.CART_SESSION_KEY) return;
  (await cookies()).set(ORDER_COOKIE, seal(JSON.stringify(ref), env.CART_SESSION_KEY), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/order-confirmation",
    maxAge: ORDER_COOKIE_MAX_AGE,
  });
}

const money = z.string().regex(/^-?\d+$/);
const orderSchema = z
  .object({
    id: z.number(),
    status: z.string(),
    items: z.array(
      z
        .object({
          name: z.string(),
          quantity: z.number(),
          totals: z.object({ line_total: money, currency_minor_unit: z.number() }).passthrough(),
        })
        .passthrough(),
    ),
    totals: z
      .object({
        total_items: money,
        total_shipping: money.nullable(),
        total_discount: money,
        total_tax: money,
        total_price: money,
        currency_minor_unit: z.number(),
      })
      .passthrough(),
    shipping_address: z
      .object({ first_name: z.string(), last_name: z.string(), address_1: z.string(), address_2: z.string(), city: z.string(), state: z.string(), postcode: z.string() })
      .passthrough(),
  })
  .passthrough();

export interface ConfirmedOrder {
  number: string;
  status: string;
  items: { name: string; quantity: number; total: number }[];
  subtotal: number;
  shipping: number;
  discount: number;
  tax: number;
  total: number;
  shipTo: string[];
}

const major = (minor: string | null, unit: number) => (minor ? Number(minor) / 10 ** unit : 0);

/** The order this browser just placed, or null (no cookie, expired, or WooCommerce unavailable). */
export async function readConfirmedOrder(): Promise<ConfirmedOrder | null> {
  if (!env.CART_SESSION_KEY || !env.WOOCOMMERCE_URL) return null;
  const raw = unseal((await cookies()).get(ORDER_COOKIE)?.value, env.CART_SESSION_KEY);
  if (!raw) return null;
  let ref: OrderReference;
  try {
    ref = reference.parse(JSON.parse(raw));
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.WOOCOMMERCE_API_TIMEOUT_MS);
  try {
    const response = await fetch(
      storeUrl(`order/${ref.id}`, { key: ref.key, billing_email: ref.email }),
      { cache: "no-store", redirect: "error", signal: controller.signal, headers: { accept: "application/json" } },
    );
    if (!response.ok) return null;
    const order = orderSchema.parse(await response.json());
    const unit = order.totals.currency_minor_unit;
    const a = order.shipping_address;
    return {
      number: ref.number,
      status: order.status,
      items: order.items.map((item) => ({
        name: decodeEntities(item.name),
        quantity: item.quantity,
        total: major(item.totals.line_total, item.totals.currency_minor_unit),
      })),
      subtotal: major(order.totals.total_items, unit),
      shipping: major(order.totals.total_shipping, unit),
      discount: major(order.totals.total_discount, unit),
      tax: major(order.totals.total_tax, unit),
      total: major(order.totals.total_price, unit),
      shipTo: [
        `${a.first_name} ${a.last_name}`.trim(),
        [a.address_1, a.address_2].filter(Boolean).join(", "),
        `${a.city}, ${a.state} ${a.postcode}`.trim(),
      ].filter((line) => line && line !== ",").map((line) => decodeEntities(line)),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
