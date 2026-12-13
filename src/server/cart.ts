import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";
import { env } from "@/env";
import { EMPTY_CART, mapStoreCart, storeErrorMessage, type CartView } from "@/lib/cart-mapping";
import { seal, unseal } from "@/lib/seal";
import { CustomerFacingError } from "@/server/errors";
import { storeUrl } from "@/server/wordpress/store-api";

/* The WooCommerce cart, proxied server-side (docs/WOOCOMMERCE_FLOW.md).
   WooCommerce owns the cart: items, prices, stock, shipping and totals. The
   browser only holds the WooCommerce Cart-Token, sealed (AES-256-GCM with
   CART_SESSION_KEY) in the HttpOnly cookie `t2_cart`.

   Mutations are sent once and never retried. One exception, which cannot
   double-apply: when WooCommerce rejects an expired/invalid Cart-Token (401)
   before touching any cart, an add-to-cart is sent once more with a new cart. */

export const CART_COOKIE = "t2_cart";
const CART_COOKIE_MAX_AGE = 60 * 60 * 48; // WooCommerce guest sessions last 48 h.

export type CartChange =
  | { type: "add"; id: number; quantity: number }
  | { type: "shipping"; packageId: number; rateId: string }
  | { type: "update"; key: string; quantity: number }
  | { type: "remove"; key: string }
  | { type: "clear" };

function cartKey(): string {
  if (!env.CART_SESSION_KEY || !env.WOOCOMMERCE_URL) {
    throw new CustomerFacingError("The cart is not available right now.", 503);
  }
  return env.CART_SESSION_KEY;
}

type StoreReply = { status: number; data: unknown; token: string | null };

async function storeCartCall(
  method: "GET" | "POST" | "DELETE",
  route: string,
  token: string | null,
  body?: Record<string, unknown>,
): Promise<StoreReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.WOOCOMMERCE_API_TIMEOUT_MS);
  try {
    const response = await fetch(storeUrl(route), {
      method,
      headers: {
        accept: "application/json",
        ...(body ? { "content-type": "application/json" } : {}),
        ...(token ? { "cart-token": token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    return { status: response.status, data, token: response.headers.get("cart-token") ?? token };
  } catch (error) {
    if (error instanceof CustomerFacingError) throw error;
    throw new CustomerFacingError(
      error instanceof Error && error.name === "AbortError"
        ? "The store took too long to answer. Please try again."
        : "The store could not be reached. Please try again.",
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}

async function readToken(secret: string) {
  return unseal((await cookies()).get(CART_COOKIE)?.value, secret);
}

async function writeToken(token: string | null, secret: string) {
  const jar = await cookies();
  if (!token) {
    jar.delete(CART_COOKIE);
    return;
  }
  jar.set(CART_COOKIE, seal(token, secret), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CART_COOKIE_MAX_AGE,
  });
}

function toView(reply: StoreReply): CartView {
  try {
    return mapStoreCart(reply.data, env.WOOCOMMERCE_URL ?? "");
  } catch {
    throw new CustomerFacingError("The store returned an unexpected cart.", 502);
  }
}

const rejectedToken = (reply: StoreReply) => reply.status === 401 || reply.status === 403;

/** The visitor's cart. No cookie means an empty cart and no WordPress request. */
export async function getCart(): Promise<CartView> {
  const secret = cartKey();
  const token = await readToken(secret);
  if (!token) {
    // Drop a cookie that no longer unseals (tampered, or the key was rotated).
    if ((await cookies()).has(CART_COOKIE)) await writeToken(null, secret);
    return EMPTY_CART;
  }
  const reply = await storeCartCall("GET", "cart", token);
  if (rejectedToken(reply)) {
    await writeToken(null, secret);
    return EMPTY_CART;
  }
  if (reply.status !== 200) throw new CustomerFacingError("The cart could not be loaded.", 502);
  await writeToken(reply.token, secret);
  return toView(reply);
}

async function newCartToken(): Promise<string> {
  const reply = await storeCartCall("GET", "cart", null);
  if (reply.status !== 200 || !reply.token) {
    throw new CustomerFacingError("The cart could not be started. Please try again.", 502);
  }
  return reply.token;
}

function send(change: CartChange, token: string) {
  switch (change.type) {
    case "add":
      return storeCartCall("POST", "cart/add-item", token, { id: change.id, quantity: change.quantity });
    case "update":
      return storeCartCall("POST", "cart/update-item", token, { key: change.key, quantity: change.quantity });
    case "remove":
      return storeCartCall("POST", "cart/remove-item", token, { key: change.key });
    case "clear":
      return storeCartCall("DELETE", "cart/items", token);
    case "shipping":
      return storeCartCall("POST", "cart/select-shipping-rate", token, {
        package_id: change.packageId,
        rate_id: change.rateId,
      });
  }
}

/**
 * For the checkout handoff: the current Cart-Token if WooCommerce confirms the cart
 * has items, otherwise null. The cookie is refreshed with any rotated token.
 */
export async function cartTokenForCheckout(): Promise<string | null> {
  const secret = cartKey();
  const token = await readToken(secret);
  if (!token) return null;
  const reply = await storeCartCall("GET", "cart", token);
  if (rejectedToken(reply)) {
    await writeToken(null, secret);
    return null;
  }
  if (reply.status !== 200) throw new CustomerFacingError("The cart could not be loaded.", 502);
  await writeToken(reply.token, secret);
  return toView(reply).items.length && reply.token ? reply.token : null;
}

/** After the return from WooCommerce: keep the session it reports, or forget the cart. */
export async function adoptCartToken(token: string | null) {
  await writeToken(token, cartKey());
}

/** Applies one change in WooCommerce and returns WooCommerce's resulting cart. */
export async function changeCart(change: CartChange): Promise<CartView> {
  const secret = cartKey();
  let token = await readToken(secret);

  if (!token) {
    if (change.type !== "add") return EMPTY_CART;
    token = await newCartToken();
  }

  let reply = await send(change, token);
  if (rejectedToken(reply)) {
    await writeToken(null, secret);
    if (change.type !== "add") {
      throw new CustomerFacingError("Your cart expired. Please add your products again.", 409);
    }
    reply = await send(change, await newCartToken());
  }

  if (reply.status === 200 && change.type === "clear") {
    // DELETE cart/items returns the (empty) item list, not the cart.
    await writeToken(reply.token, secret);
    return EMPTY_CART;
  }
  if (reply.status !== 200 && reply.status !== 201) {
    if (reply.token) await writeToken(reply.token, secret);
    throw new CustomerFacingError(
      storeErrorMessage(reply.data),
      reply.status >= 400 && reply.status < 500 ? reply.status : 502,
    );
  }
  await writeToken(reply.token, secret);
  return toView(reply);
}

/* ------------------------------------------------------------ checkout */

export interface CheckoutAddress {
  first_name: string;
  last_name: string;
  company: string;
  address_1: string;
  address_2: string;
  city: string;
  state: string;
  postcode: string;
  country: "US";
  phone: string;
}

export interface PlacedOrder {
  id: number;
  number: string;
  key: string;
  status: string;
}

const placedOrderSchema = z
  .object({
    order_id: z.number().int().positive(),
    order_number: z.union([z.string(), z.number()]).transform(String),
    order_key: z.string().regex(/^wc_order_[A-Za-z0-9]+$/),
    status: z.string(),
    payment_result: z
      .object({ payment_status: z.string() })
      .passthrough()
      .nullish(),
  })
  .passthrough();

/**
 * Places the order in WooCommerce (Store API checkout) for the visitor's cart.
 * WooCommerce validates the address, prices the cart, creates the order (reusing
 * the same draft order on a repeat submit), runs the payment gateway and sends the
 * emails. Sent exactly once; never retried.
 */
export async function placeOrder(input: {
  email: string;
  address: CheckoutAddress;
  paymentMethod: string;
  note: string;
}): Promise<PlacedOrder> {
  const secret = cartKey();
  const token = await readToken(secret);
  if (!token) throw new CustomerFacingError("Your cart is empty.", 409);

  const reply = await storeCartCall("POST", "checkout", token, {
    billing_address: { ...input.address, email: input.email },
    shipping_address: input.address,
    payment_method: input.paymentMethod,
    customer_note: input.note,
  });

  if (rejectedToken(reply)) {
    await writeToken(null, secret);
    throw new CustomerFacingError("Your cart expired. Please add your products again.", 409);
  }
  if (reply.status !== 200 && reply.status !== 201) {
    throw new CustomerFacingError(
      storeErrorMessage(reply.data),
      reply.status >= 400 && reply.status < 500 ? reply.status : 502,
    );
  }
  const parsed = placedOrderSchema.safeParse(reply.data);
  if (!parsed.success) throw new CustomerFacingError("The order could not be confirmed. Please contact us before ordering again.", 502);
  if (parsed.data.payment_result?.payment_status === "failure") {
    throw new CustomerFacingError("The payment could not be completed. Please try again.", 402);
  }
  await writeToken(reply.token, secret);
  return {
    id: parsed.data.order_id,
    number: parsed.data.order_number,
    key: parsed.data.order_key,
    status: parsed.data.status,
  };
}
