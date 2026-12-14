import { z } from "zod";
import { decodeEntities } from "@/lib/catalog-mapping";
import { CustomerFacingError } from "@/server/errors";
import {
  allowRequest,
  assertSameOrigin,
  errorResponse,
  jsonNoStore,
  readSmallJson,
} from "@/server/request-guard";
import { BridgeError, bridgeRequest } from "@/server/wordpress/bridge";

export const dynamic = "force-dynamic";

/* POST { orderNumber, email }: look up a real WooCommerce order through NVM Headless
   Core (`nvm/v1/track-order`). Core answers only when the number AND billing email
   match, gives the same answer for "no such order" and "wrong email", and throttles
   each number+email pair. This route adds a per-visitor limit so one visitor cannot
   try many order numbers. */

const input = z.object({
  orderNumber: z.string().trim().regex(/^#?\d{1,20}$/),
  email: z.string().trim().email().max(100),
});

const coreOrder = z.object({
  order: z.object({
    number: z.union([z.string(), z.number()]).transform(String),
    date: z.string().nullable(),
    status: z.string(),
    status_label: z.string(),
    total: z.union([z.string(), z.number()]).transform(String),
    currency: z.string(),
    items: z.array(z.object({ name: z.string(), quantity: z.number() })),
  }),
});

function visitorKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (!allowRequest(`track:${visitorKey(request)}`, 10, 10 * 60 * 1000)) {
      throw new CustomerFacingError("Too many attempts. Wait a few minutes and try again.", 429);
    }
    const parsed = input.safeParse(await readSmallJson(request));
    if (!parsed.success) throw new CustomerFacingError("Enter a valid order number and billing email.", 400);

    let reply: z.infer<typeof coreOrder>;
    try {
      reply = await bridgeRequest(
        "track-order",
        { order_number: parsed.data.orderNumber.replace(/^#/, ""), email: parsed.data.email.toLowerCase() },
        (value) => coreOrder.parse(value),
      );
    } catch (error) {
      if (error instanceof BridgeError && error.status === 404) {
        return jsonNoStore({ ok: false, notFound: true }, 404);
      }
      throw error;
    }

    const o = reply.order;
    return jsonNoStore({
      ok: true,
      order: {
        number: o.number,
        date: o.date,
        status: o.status,
        statusLabel: decodeEntities(o.status_label),
        total: o.total,
        currency: o.currency,
        items: o.items.map((item) => ({ name: decodeEntities(item.name), quantity: item.quantity })),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
