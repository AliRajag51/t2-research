import { z } from "zod";
import { decodeEntities } from "./catalog-mapping.ts";
import { wordPressUploadUrl } from "./wp-urls.ts";

/**
 * WooCommerce Store API cart → the storefront's cart view.
 * WooCommerce does all the arithmetic; amounts are only converted from minor units for display.
 */

const money = z.string().regex(/^-?\d+$/);

const cartItemSchema = z
  .object({
    key: z.string().min(1).max(64),
    id: z.number().int().positive(),
    quantity: z.number().int().nonnegative(),
    name: z.string(),
    permalink: z.string().optional().default(""),
    images: z.array(z.object({ src: z.string() }).passthrough()).default([]),
    variation: z
      .array(z.object({ attribute: z.string(), value: z.string() }).passthrough())
      .default([]),
    quantity_limits: z
      .object({ maximum: z.number().int().nonnegative() })
      .passthrough()
      .optional(),
    prices: z
      .object({ price: money, regular_price: money, currency_minor_unit: z.number().int().min(0).max(4) })
      .passthrough(),
    totals: z
      .object({ line_subtotal: money, line_total: money, currency_minor_unit: z.number().int().min(0).max(4) })
      .passthrough(),
  })
  .passthrough();

export const storeCartSchema = z
  .object({
    items: z.array(cartItemSchema),
    items_count: z.number().int().nonnegative(),
    needs_shipping: z.boolean().optional().default(true),
    has_calculated_shipping: z.boolean().optional().default(false),
    totals: z
      .object({
        total_items: money,
        total_discount: money,
        total_shipping: money.nullable(),
        total_tax: money,
        total_price: money,
        currency_code: z.string(),
        currency_minor_unit: z.number().int().min(0).max(4),
      })
      .passthrough(),
    errors: z.array(z.object({ message: z.string() }).passthrough()).default([]),
    shipping_rates: z
      .array(
        z
          .object({
            package_id: z.union([z.number(), z.string()]),
            shipping_rates: z.array(
              z
                .object({ rate_id: z.string(), name: z.string(), price: money, selected: z.boolean() })
                .passthrough(),
            ),
          })
          .passthrough(),
      )
      .default([]),
    coupons: z
      .array(
        z
          .object({ code: z.string(), totals: z.object({ total_discount: money }).passthrough() })
          .passthrough(),
      )
      .default([]),
    payment_methods: z.array(z.string()).default([]),
  })
  .passthrough();

export interface CartLine {
  key: string;
  /** WooCommerce id added to the cart: the variation id, or the product id for simple products. */
  id: string;
  name: string;
  slug: string;
  variantLabel: string;
  image?: string;
  quantity: number;
  price: number;
  regularPrice: number;
  lineTotal: number;
  maxQuantity: number | null;
}

export interface ShippingOption {
  packageId: number;
  rateId: string;
  name: string;
  price: number;
  selected: boolean;
}

export interface AppliedCoupon {
  code: string;
  discount: number;
}

export interface CartView {
  items: CartLine[];
  itemCount: number;
  currency: string;
  subtotal: number;
  /** Already included in the subtotal: WooCommerce's regular price minus the price it
   *  charges, over all lines (Bundle & Save pack discounts, and any sale prices). */
  savings: number;
  discount: number;
  /** null until WooCommerce has a shipping address/rate. */
  shipping: number | null;
  tax: number;
  total: number;
  notices: string[];
  /** Shipping choices WooCommerce offers for this cart (first package). */
  shippingOptions: ShippingOption[];
  /** Coupons WooCommerce accepted, with the discount it computed for each. */
  coupons: AppliedCoupon[];
  /** Enabled WooCommerce payment gateway ids, e.g. ["cod"]. */
  paymentMethods: string[];
}

export const EMPTY_CART: CartView = {
  items: [],
  itemCount: 0,
  currency: "USD",
  subtotal: 0,
  savings: 0,
  discount: 0,
  shipping: null,
  tax: 0,
  total: 0,
  notices: [],
  shippingOptions: [],
  coupons: [],
  paymentMethods: [],
};

const toMajor = (minor: string, unit: number) => Number(minor) / 10 ** unit;

function slugFromPermalink(permalink: string): string {
  try {
    const parts = new URL(permalink).pathname.split("/").filter(Boolean);
    const slug = parts.at(-1) ?? "";
    return /^[a-z0-9-]+$/i.test(slug) ? slug : "";
  } catch {
    return "";
  }
}

function clean(text: string, max = 300) {
  return decodeEntities(text.replace(/<[^>]*>/g, "")).trim().slice(0, max);
}

/** Whole minor units (cents) saved against WooCommerce's regular prices, in integers. */
function lineSavings(items: z.infer<typeof storeCartSchema>["items"]): number {
  return items.reduce((total, item) => {
    const saved = Number(item.prices.regular_price) - Number(item.prices.price);
    return total + (Number.isFinite(saved) && saved > 0 ? saved * item.quantity : 0);
  }, 0);
}

/** Throws if the payload is not a Store API cart (the caller treats that as a backend error). */
export function mapStoreCart(payload: unknown, baseUrl: string): CartView {
  const cart = storeCartSchema.parse(payload);
  const unit = cart.totals.currency_minor_unit;
  return {
    items: cart.items.map((item) => {
      const max = item.quantity_limits?.maximum;
      return {
        key: item.key,
        id: String(item.id),
        name: clean(item.name),
        slug: slugFromPermalink(item.permalink),
        variantLabel: item.variation.map((v) => clean(v.value, 60)).join(" · "),
        image: wordPressUploadUrl(item.images[0]?.src, baseUrl) || undefined,
        quantity: item.quantity,
        price: toMajor(item.prices.price, item.prices.currency_minor_unit),
        regularPrice: toMajor(item.prices.regular_price, item.prices.currency_minor_unit),
        lineTotal: toMajor(item.totals.line_subtotal, item.totals.currency_minor_unit),
        maxQuantity: max != null && max < 9999 ? max : null,
      };
    }),
    itemCount: cart.items_count,
    currency: cart.totals.currency_code,
    subtotal: toMajor(cart.totals.total_items, unit),
    savings: lineSavings(cart.items) / 10 ** unit,
    discount: toMajor(cart.totals.total_discount, unit),
    shipping:
      cart.needs_shipping && cart.totals.total_shipping !== null
        ? toMajor(cart.totals.total_shipping, unit)
        : null,
    tax: toMajor(cart.totals.total_tax, unit),
    total: toMajor(cart.totals.total_price, unit),
    notices: cart.errors.map((e) => clean(e.message)).filter(Boolean),
    shippingOptions: cart.shipping_rates.slice(0, 1).flatMap((pkg) =>
      pkg.shipping_rates.map((rate) => ({
        packageId: Number(pkg.package_id) || 0,
        rateId: rate.rate_id,
        name: clean(rate.name, 80),
        price: toMajor(rate.price, unit),
        selected: rate.selected,
      })),
    ),
    coupons: cart.coupons.map((coupon) => ({
      code: clean(coupon.code, 60),
      discount: toMajor(coupon.totals.total_discount, unit),
    })),
    paymentMethods: cart.payment_methods.filter((id) => /^[a-z0-9_-]{1,40}$/i.test(id)),
  };
}

/** Customer-facing text from a Store API error body; never echoes anything unexpected. */
export function storeErrorMessage(payload: unknown): string {
  const parsed = z.object({ message: z.string() }).passthrough().safeParse(payload);
  const text = parsed.success ? clean(parsed.data.message, 200) : "";
  return text || "The cart could not be updated. Please try again.";
}
