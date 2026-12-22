import { z } from "zod";
import type { Product, ProductVariant } from "../data/products.ts";
import { wordPressUploadUrl } from "./wp-urls.ts";

/* WooCommerce Store API product -> the storefront's Product shape.

   Pure module (no server-only, next/* or path aliases) so node:test can load
   it. Every upstream field is validated; a product that does not validate is
   skipped and reported, never guessed. Prices are converted from WooCommerce's
   minor units for DISPLAY only: totals always come from the WooCommerce cart.

   Variations come from Elite Edge Commerce's `extensions.ee.variations`
   projection (one request per 100 products, no per-variation reads). */

/** The `_fields` the catalogue requests. Keep in sync with the schema below. */
export const CATALOG_FIELDS = [
  "id",
  "name",
  "slug",
  "type",
  "short_description",
  "description",
  "prices",
  "images",
  "categories",
  "attributes",
  "is_in_stock",
  "extensions",
].join(",");

const minor = z.string().regex(/^-?\d+$/);

const image = z.object({ id: z.number().optional(), src: z.string(), alt: z.string().optional() });

const eeVariation = z.object({
  id: z.number().int().positive(),
  label: z.string(),
  sku: z.string().optional().default(""),
  price: minor,
  regular_price: minor,
  in_stock: z.boolean(),
  image: z.object({ src: z.string(), alt: z.string().optional() }).nullable().optional(),
  coa_url: z.string().optional().default(""),
});

const eeContract = z
  .object({
    key: z.string().optional().default(""),
    variations: z.array(eeVariation).default([]),
    coa_url: z.string().optional().default(""),
    research: z
      .object({ storage: z.string().optional().default(""), batch: z.string().optional().default("") })
      .passthrough()
      .optional(),
    projection: z.number().optional(),
  })
  .passthrough();

export const storeProductSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  slug: z.string().min(1),
  type: z.string(),
  short_description: z.string().optional().default(""),
  description: z.string().optional().default(""),
  prices: z.object({
    price: minor,
    regular_price: minor,
    currency_minor_unit: z.number().int().min(0).max(4),
  }),
  images: z.array(image).default([]),
  categories: z.array(z.object({ id: z.number(), name: z.string(), slug: z.string() })).default([]),
  attributes: z
    .array(z.object({ name: z.string(), terms: z.array(z.object({ name: z.string() })).default([]) }).passthrough())
    .default([]),
  is_in_stock: z.boolean(),
  extensions: z.object({ ee: eeContract.optional() }).passthrough().optional(),
});

export type StoreProduct = z.infer<typeof storeProductSchema>;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  trade: "™",
  reg: "®",
  copy: "©",
  sup2: "²",
};

/** Decodes the HTML entities WordPress puts in titles and excerpts. */
export function decodeEntities(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (match, code: string) => {
    if (code.startsWith("#")) {
      const n = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Plain text from WordPress HTML (descriptions are rendered as text, never as HTML). */
export function plainText(html: string) {
  return decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

const toMajor = (value: string, unit: number) => Number(value) / 10 ** unit;

function strengthOf(product: StoreProduct) {
  const attr = product.attributes.find((a) => a.name.toLowerCase() === "strength") ?? product.attributes[0];
  return attr?.terms[0]?.name ?? "";
}

/** Category slug the T2 Pack Discounts plugin excludes (its EXCLUDED_CATEGORY); keep both in step. */
export const NO_BUNDLE_CATEGORY = "research-supplies";

/** Maps one validated Store API product. `baseUrl` is the configured WordPress URL. */
export function mapStoreProduct(p: StoreProduct, baseUrl: string): Product {
  const unit = p.prices.currency_minor_unit;
  const images = p.images.map((i) => wordPressUploadUrl(i.src, baseUrl)).filter(Boolean);
  const mainImage = images[0];
  const ee = p.extensions?.ee;
  const coa = ee?.coa_url ? ee.coa_url : undefined;

  let variants: ProductVariant[];
  if (p.type === "variable" && ee?.variations.length) {
    variants = ee.variations.map((v) => ({
      id: String(v.id),
      label: decodeEntities(v.label),
      sku: v.sku || undefined,
      price: toMajor(v.price, unit),
      compareAt: toMajor(v.regular_price, unit),
      inStock: v.in_stock,
      stock: null,
      image: wordPressUploadUrl(v.image?.src, baseUrl) || mainImage,
    }));
  } else {
    variants = [
      {
        id: String(p.id),
        label: strengthOf(p),
        price: toMajor(p.prices.price, unit),
        compareAt: toMajor(p.prices.regular_price, unit),
        inStock: p.is_in_stock,
        stock: null,
        image: mainImage,
        ...(images.length > 1 ? { images } : {}),
      },
    ];
  }

  const research = ee?.research;
  return {
    id: String(p.id),
    slug: p.slug,
    name: decodeEntities(p.name),
    category: p.categories[0] ? decodeEntities(p.categories[0].name) : undefined,
    description: plainText(p.short_description || p.description) || undefined,
    image: mainImage,
    badge: null,
    variants,
    defaultVariant: 0,
    active: true,
    gallery: images,
    coa,
    storage: research?.storage || undefined,
    batch: research?.batch || undefined,
    bundleEligible: !p.categories.some((c) => c.slug === NO_BUNDLE_CATEGORY),
  };
}

export type CatalogMapResult = { products: Product[]; skipped: { id: unknown; reason: string }[] };

/** Validates and maps a page of Store API products, skipping (and reporting) invalid ones. */
export function mapCatalogPage(payload: unknown, baseUrl: string): CatalogMapResult {
  const result: CatalogMapResult = { products: [], skipped: [] };
  if (!Array.isArray(payload)) {
    result.skipped.push({ id: null, reason: "response is not an array" });
    return result;
  }
  for (const item of payload) {
    const parsed = storeProductSchema.safeParse(item);
    if (!parsed.success) {
      result.skipped.push({
        id: (item as { id?: unknown } | null)?.id ?? null,
        reason: parsed.error.issues[0]?.path.join(".") || "invalid",
      });
      continue;
    }
    const product = mapStoreProduct(parsed.data, baseUrl);
    if (!product.variants.length) {
      result.skipped.push({ id: parsed.data.id, reason: "no purchasable variants" });
      continue;
    }
    result.products.push(product);
  }
  return result;
}
