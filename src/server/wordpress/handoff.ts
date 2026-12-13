import "server-only";

import { z } from "zod";
import { env } from "@/env";
import { wordPressStoreUrl } from "@/lib/wp-urls";
import { bridgeRequest } from "@/server/wordpress/bridge";

/* The single-use handoff into WooCommerce's checkout and the way back
   (NVM Headless Core 2.7.5, docs/WOOCOMMERCE_FLOW.md section 4).

   Out: the bridge binds the cart's Cart-Token into a 120-second single-use
   code and answers with the WordPress URL that redeems it; the browser is sent
   there as a top-level navigation, and WooCommerce's own checkout takes over.
   Back: "Back to shop"/receipt links on WordPress send the browser to
   /api/cart/adopt with a new single-use code, which tells us the WooCommerce
   session the browser now holds and whether an order was placed. */

const handoffSchema = z.object({
  code: z.string().min(1),
  checkout_url: z.string().min(1),
});

const adoptionSchema = z.object({
  cart_token: z.string().nullish(),
  order_completed: z.boolean().default(false),
});

/** The WordPress checkout URL for this cart, pinned to the configured store host. */
export async function checkoutHandoffUrl(cartToken: string): Promise<string | null> {
  const payload = await bridgeRequest("handoff-code", { cart_token: cartToken }, (value) =>
    handoffSchema.parse(value),
  );
  // Upstream data about to become a browser navigation: same host as WOOCOMMERCE_URL only.
  return wordPressStoreUrl(payload.checkout_url, env.WOOCOMMERCE_URL) ?? null;
}

export type Adoption = {
  /** The WooCommerce session's Cart-Token now held by the browser, if any. */
  cartToken: string | null;
  /** Core verified a receipt: the cart that went to checkout became an order. */
  orderCompleted: boolean;
};

/** Redeems the return code. Throws BridgeError if the bridge refuses or is unreachable. */
export async function redeemReturnCode(code: string): Promise<Adoption> {
  const payload = await bridgeRequest("redeem-code", { code }, (value) => adoptionSchema.parse(value));
  return { cartToken: payload.cart_token ?? null, orderCompleted: payload.order_completed };
}
