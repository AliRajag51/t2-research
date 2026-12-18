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

const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[\p{L}\p{N} _.\-]+$/u),
});

async function readCode(request: Request): Promise<string> {
  assertSameOrigin(request);
  const result = couponSchema.safeParse(await readSmallJson(request));
  if (!result.success) throw new CustomerFacingError("Please enter a valid coupon code.", 400);
  return result.data.code;
}

/** POST { code }: apply a coupon. WooCommerce validates it and computes the discount. */
export async function POST(request: Request) {
  try {
    const code = await readCode(request);
    return jsonNoStore({ ok: true, cart: await changeCart({ type: "apply-coupon", code }) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE { code }: remove an applied coupon. */
export async function DELETE(request: Request) {
  try {
    const code = await readCode(request);
    return jsonNoStore({ ok: true, cart: await changeCart({ type: "remove-coupon", code }) });
  } catch (error) {
    return errorResponse(error);
  }
}
