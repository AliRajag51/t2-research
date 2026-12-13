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

const itemKey = z.string().regex(/^[a-f0-9]{32}$/);
const addSchema = z.object({
  id: z.number().int().positive().max(2_147_483_647),
  quantity: z.number().int().min(1).max(99),
});
const updateSchema = z.object({ key: itemKey, quantity: z.number().int().min(0).max(99) });
const removeSchema = z.object({ key: itemKey });

async function parse<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  assertSameOrigin(request);
  const result = schema.safeParse(await readSmallJson(request));
  if (!result.success) throw new CustomerFacingError("Invalid cart request.", 400);
  return result.data;
}

/** POST { id, quantity }: add a product (variation id, or product id for simple products). */
export async function POST(request: Request) {
  try {
    const { id, quantity } = await parse(request, addSchema);
    return jsonNoStore({ ok: true, cart: await changeCart({ type: "add", id, quantity }) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** PATCH { key, quantity }: set a line's quantity (0 removes it). */
export async function PATCH(request: Request) {
  try {
    const { key, quantity } = await parse(request, updateSchema);
    const cart = await changeCart(
      quantity === 0 ? { type: "remove", key } : { type: "update", key, quantity },
    );
    return jsonNoStore({ ok: true, cart });
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE { key }: remove a line. */
export async function DELETE(request: Request) {
  try {
    const { key } = await parse(request, removeSchema);
    return jsonNoStore({ ok: true, cart: await changeCart({ type: "remove", key }) });
  } catch (error) {
    return errorResponse(error);
  }
}
