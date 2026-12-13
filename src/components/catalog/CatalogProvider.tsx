"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Product } from "@/data/products";

/* The WooCommerce catalogue, loaded once on the server (src/server/catalog.ts)
   and handed to client components. Filtering, sorting and search run over this
   list in the browser: no request per keystroke. */

const CatalogContext = createContext<Product[]>([]);

export function CatalogProvider({ products, children }: { products: Product[]; children: ReactNode }) {
  return <CatalogContext.Provider value={products}>{children}</CatalogContext.Provider>;
}

/** All published products, in the order set in WordPress (menu order). */
export function useCatalog() {
  return useContext(CatalogContext);
}
