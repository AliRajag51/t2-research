// =====================================
// T² RESEARCH LABS PRODUCT TYPES
// =====================================
// The catalogue itself now comes from WooCommerce (the source of truth):
//   server: src/server/catalog.ts  ->  mapping: src/lib/catalog-mapping.ts
//   client: useCatalog() from src/components/catalog/CatalogProvider.tsx
// Products are managed in WordPress -> Products. Do not hardcode products here.
// These types are the shape the existing UI components render.

export interface ProductVariant {
  /** The id WooCommerce adds to the cart: the variation id, or the product id for a simple product. */
  id: string;
  label: string;
  /** Display price in major units, from WooCommerce. Never used for totals. */
  price: number;
  compareAt?: number;
  inStock?: boolean;
  stock?: number | null;
  image?: string;
  images?: string[];
  strength?: string;
  size?: string;
  sku?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category?: string;
  description?: string;
  image?: string;
  badge?: string | null;
  variants: ProductVariant[];
  defaultVariant?: number;
  price?: number;
  compareAt?: number;
  active?: boolean;
  gallery?: string[];
  coa?: string;
  certificates?: ProductCertificate[];
  specifications?: Record<string, string>;
  storage?: string;
  batch?: string;
  lot?: string;
  laboratory?: string;
  method?: string;
  /** False for products WooCommerce never pack-discounts (Research Supplies category): no Bundle & Save. */
  bundleEligible?: boolean;
}

export interface ProductCertificate {
  id?: string | number;
  lot?: string;
  date?: string;
  purity?: string | number;
  laboratory?: string;
  url?: string;
  href?: string;
}
