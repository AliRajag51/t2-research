import { z } from "zod";
import { changeCart } from "@/server/cart";
import { CustomerFacingError } from "@/server/errors";
import {
  assertSameOrigin,
  errorResponse,
  jsonNoStore,
  readSmallJson,
} from "@/server/request-guard";

export const dynamic = "force-dynamic";

const selectSchema = z.object({
  packageId: z.number().int().min(0).max(99),
  rateId: z.string().regex(/^[a-z0-9_-]{1,40}:[0-9]{1,10}$/i),
});

/** POST { packageId, rateId }: choose one of the shipping rates WooCommerce offered. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const result = selectSchema.safeParse(await readSmallJson(request));
    if (!result.success) throw new CustomerFacingError("Invalid shipping choice.", 400);
    const { packageId, rateId } = result.data;
    return jsonNoStore({ ok: true, cart: await changeCart({ type: "shipping", packageId, rateId }) });
  } catch (error) {
    return errorResponse(error);
  }
}
