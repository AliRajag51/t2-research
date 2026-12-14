/* Bundle & Save tiers. WooCommerce charges them: the "T2 Pack Discounts" plugin
   (integrations/wordpress/t2-pack-discounts) applies the same tiers to each cart
   line by its quantity, with the same whole-cent rounding. The storefront only
   previews them; the cart always shows WooCommerce's prices. Keep both in step. */
export const PACK_OPTIONS = [
  { quantity: 2, label: "2 Vials", discountPercent: 5 },
  { quantity: 3, label: "3–4 Vials", discountPercent: 10 },
  { quantity: 5, label: "5–9 Vials", discountPercent: 15 },
  { quantity: 10, label: "10+ Vials", discountPercent: 20 },
] as const;

/** Discount for a cart line of this many vials of one strength. */
export const getDiscountPercent = (quantity: number) => {
  let percent = 0;
  for (const pack of PACK_OPTIONS) if (quantity >= pack.quantity) percent = pack.discountPercent;
  return percent;
};

/** The pack tier a quantity falls into (the highest tier it reaches), if any. */
export const getPackTier = (quantity: number) =>
  [...PACK_OPTIONS].reverse().find((pack) => quantity >= pack.quantity);

/** Per-vial price after the tier discount, rounded to whole cents like WooCommerce. */
export const getPackUnitPrice = (unitPrice: number, quantity: number) => {
  const cents = Math.round(unitPrice * 100);
  return Math.round((cents * (100 - getDiscountPercent(quantity))) / 100) / 100;
};

/** Preview of a line's total: per-vial pack price times the quantity. */
export const getPackTotal = (unitPrice: number, quantity: number) =>
  Math.round(getPackUnitPrice(unitPrice, quantity) * 100 * quantity) / 100;

export const formatMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
