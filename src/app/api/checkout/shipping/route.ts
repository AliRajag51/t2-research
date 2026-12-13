import { z } from "zod";
import { changeCart } from "@/server/cart";
import { CustomerFacingError } from "@/server/errors";
import { assertSameOrigin, errorResponse, jsonNoStore, readSmallJson } from "@/server/request-guard";

export const dynamic = "force-dynamic";

const schema = z.object({
  packageId: z.number().int().min(0).max(20),
  rateId: z.string().regex(/^[a-z0-9_]{1,40}:\d{1,6}$/),
});

/** POST { packageId, rateId }: choose one of the shipping rates WooCommerce offered. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = schema.safeParse(await readSmallJson(request));
    if (!parsed.success) throw new CustomerFacingError("Invalid shipping choice.", 400);
    const cart = await changeCart({ type: "shipping", ...parsed.data });
    return jsonNoStore({ ok: true, cart });
  } catch (error) {
    return errorResponse(error);
  }
}
