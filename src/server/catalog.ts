import "server-only";

import { cache } from "react";
import { env } from "@/env";
import type { Product } from "@/data/products";
import { CATALOG_FIELDS, mapCatalogPage } from "@/lib/catalog-mapping";
import { storeGet } from "@/server/wordpress/store-api";

/* The whole public catalogue, read from the WooCommerce Store API.

   WordPress load (docs/PERFORMANCE_OPTIMIZATION.md):
   - One read per page of 100 products, pages walked one at a time
     (concurrency 1), narrowed with `_fields`. 25 products = 1 request.
   - Cached in the Next data cache under the `catalog` tag for at most an hour;
     a signed webhook from Elite Edge Commerce expires the tag early
     (src/app/api/webhooks/woocommerce). Browsing costs no WordPress request.
   - React `cache()` dedupes the read within one render.
   - A failed refresh serves the last good catalogue held by this process and
     is reported once; it is never retried in a loop. With no last good copy
     the error propagates, so Next keeps serving the previously generated page
     instead of an empty shop. */

export const CATALOG_TAG = "catalog";
const REVALIDATE_SECONDS = 3600;
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

const state = globalThis as typeof globalThis & {
  __t2CatalogLastGood?: Product[];
  __t2CatalogFailureReported?: boolean;
};

export function catalogConfigured() {
  return Boolean(env.WOOCOMMERCE_URL);
}

async function readCatalog(): Promise<Product[]> {
  const baseUrl = env.WOOCOMMERCE_URL;
  if (!baseUrl) return [];

  const products: Product[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data, headers } = await storeGet(
      "products",
      { per_page: PAGE_SIZE, page, orderby: "menu_order", order: "asc", _fields: CATALOG_FIELDS },
      { next: { revalidate: REVALIDATE_SECONDS, tags: [CATALOG_TAG] } },
    );
    const mapped = mapCatalogPage(data, baseUrl);
    if (mapped.skipped.length) {
      console.warn(`[catalog] skipped ${mapped.skipped.length} product(s):`, JSON.stringify(mapped.skipped));
    }
    products.push(...mapped.products);
    const totalPages = Number(headers.get("x-wp-totalpages") ?? "1");
    if (!Number.isFinite(totalPages) || page >= totalPages) break;
  }
  return products;
}

/** The catalogue for this render. Never throws while a last good copy exists. */
export const getCatalog = cache(async (): Promise<Product[]> => {
  try {
    const products = await readCatalog();
    state.__t2CatalogLastGood = products;
    state.__t2CatalogFailureReported = false;
    return products;
  } catch (error) {
    if (!state.__t2CatalogFailureReported) {
      state.__t2CatalogFailureReported = true;
      console.error("[catalog] WooCommerce catalogue read failed:", error instanceof Error ? error.message : "unknown error");
    }
    if (state.__t2CatalogLastGood) return state.__t2CatalogLastGood;
    if (process.env.NEXT_PHASE === "phase-production-build") {
      console.error("CATALOG_BUILD_DEGRADED: building with an empty catalogue.");
      return [];
    }
    throw error;
  }
});

export async function getProductBySlug(slug: string) {
  const products = await getCatalog();
  return products.find((product) => product.slug === slug && product.active !== false);
}
