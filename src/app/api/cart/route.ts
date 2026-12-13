import { changeCart, getCart } from "@/server/cart";
import { assertSameOrigin, errorResponse, jsonNoStore } from "@/server/request-guard";

export const dynamic = "force-dynamic";

/** GET: the visitor's WooCommerce cart. */
export async function GET() {
  try {
    return jsonNoStore({ ok: true, cart: await getCart() });
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE: empty the cart. */
export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    return jsonNoStore({ ok: true, cart: await changeCart({ type: "clear" }) });
  } catch (error) {
    return errorResponse(error);
  }
}
