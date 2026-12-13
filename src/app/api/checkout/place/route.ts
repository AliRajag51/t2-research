import { z } from "zod";
import { placeOrder } from "@/server/cart";
import { CustomerFacingError } from "@/server/errors";
import { rememberOrder } from "@/server/order";
import { assertSameOrigin, errorResponse, jsonNoStore, readSmallJson } from "@/server/request-guard";

export const dynamic = "force-dynamic";

/* POST: place the order. The form lives on this site; WooCommerce validates,
   prices, creates the order and sends the emails (Store API checkout).
   Only payment methods listed here can be requested; WooCommerce must also
   have them enabled. */
const PAYMENT_METHODS = ["cod"] as const;

const text = (max: number) => z.string().trim().max(max);
const schema = z.object({
  email: z.string().trim().email().max(100),
  firstName: text(60).min(1),
  lastName: text(60).min(1),
  company: text(100).default(""),
  address: text(120).min(1),
  apartment: text(120).default(""),
  city: text(80).min(1),
  state: z.string().regex(/^[A-Z]{2}$/),
  zip: z.string().trim().regex(/^\d{5}(-\d{4})?$/),
  phone: z.string().trim().regex(/^[\d\s()+.-]{0,20}$/).default(""),
  note: text(500).default(""),
  paymentMethod: z.enum(PAYMENT_METHODS),
  consent: z.literal(true),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = schema.safeParse(await readSmallJson(request, 8192));
    if (!parsed.success) {
      throw new CustomerFacingError("Please check the highlighted details and try again.", 400);
    }
    const f = parsed.data;
    const order = await placeOrder({
      email: f.email,
      paymentMethod: f.paymentMethod,
      note: f.note,
      address: {
        first_name: f.firstName,
        last_name: f.lastName,
        company: f.company,
        address_1: f.address,
        address_2: f.apartment,
        city: f.city,
        state: f.state,
        postcode: f.zip,
        country: "US",
        phone: f.phone,
      },
    });
    await rememberOrder({ id: order.id, key: order.key, email: f.email, number: order.number });
    return jsonNoStore({ ok: true, orderNumber: order.number });
  } catch (error) {
    return errorResponse(error);
  }
}
