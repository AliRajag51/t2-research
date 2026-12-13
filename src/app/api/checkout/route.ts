import { NextResponse } from "next/server";
import { env } from "@/env";
import { cartTokenForCheckout } from "@/server/cart";
import { checkoutHandoffUrl } from "@/server/wordpress/handoff";

export const dynamic = "force-dynamic";

/* "Proceed to Checkout" (a plain link, not a fetch): confirm the WooCommerce
   cart has items, mint a single-use handoff code through NVM Headless Core and
   send the browser to WooCommerce's own checkout page on WordPress. Nothing is
   created here; WooCommerce creates the order and shows its thank-you page.
   Path named by Core's contract (api_checkout). */

function go(location: string) {
  return new NextResponse(null, {
    status: 303,
    headers: {
      location,
      "Cache-Control": "private, no-store",
      // Core falls back to the Referer origin; never send the path.
      "Referrer-Policy": "origin",
    },
  });
}

export async function GET(request: Request) {
  const site = new URL(request.url).origin;
  const back = (notice: "empty" | "unavailable") => go(`${site}/cart?notice=${notice}`);

  if (!env.NVM_BRIDGE_KEY || !env.WOOCOMMERCE_URL || !env.CART_SESSION_KEY) return back("unavailable");

  let token: string | null;
  try {
    token = await cartTokenForCheckout();
  } catch {
    return back("unavailable");
  }
  if (!token) return back("empty");

  try {
    const destination = await checkoutHandoffUrl(token);
    return destination ? go(destination) : back("unavailable");
  } catch {
    return back("unavailable");
  }
}
