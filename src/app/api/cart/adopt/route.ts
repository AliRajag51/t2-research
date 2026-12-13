import { NextResponse } from "next/server";
import { env } from "@/env";
import { safeStorefrontPath } from "@/lib/wp-urls";
import { adoptCartToken } from "@/server/cart";
import { redeemReturnCode } from "@/server/wordpress/handoff";

export const dynamic = "force-dynamic";

/* The way back from WooCommerce (Core's contract path api_cart_adopt).
   The "Back to shop" links on WordPress's checkout and thank-you pages send the
   browser here with a single-use code. The code is the only credential; `to` is
   only ever a path on this site. A code that will not redeem still lands the
   customer somewhere sensible, with the cart they already had. */

function go(origin: string, path: string) {
  return new NextResponse(null, {
    status: 303,
    headers: { location: `${origin}${path}`, "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = safeStorefrontPath(url.searchParams.get("to"), "/shop");
  const code = url.searchParams.get("code") ?? "";

  if (!env.NVM_BRIDGE_KEY || !env.CART_SESSION_KEY || !/^[A-Za-z0-9_-]{1,512}$/.test(code)) {
    return go(url.origin, to);
  }

  let adoption;
  try {
    adoption = await redeemReturnCode(code);
  } catch {
    return go(url.origin, to);
  }

  // The session WooCommerce reports wins; after an order with no session left, forget the
  // spent cart so the storefront never shows a basket that has already been ordered.
  if (adoption.cartToken || adoption.orderCompleted) await adoptCartToken(adoption.cartToken);

  return go(url.origin, to);
}
