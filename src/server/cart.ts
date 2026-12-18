import "server-only";

import { cookies } from "next/headers";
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
  | { type: "update"; key: string; quantity: number }
  | { type: "remove"; key: string }
  | { type: "clear" }
  | { type: "shipping"; packageId: number; rateId: string }
  | { type: "apply-coupon"; code: string }
  | { type: "remove-coupon"; code: string };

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
    case "apply-coupon":
      return storeCartCall("POST", "cart/apply-coupon", token, { code: change.code });
    case "remove-coupon":
      return storeCartCall("POST", "cart/remove-coupon", token, { code: change.code });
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

