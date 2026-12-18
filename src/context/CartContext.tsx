"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { Product, ProductVariant } from "@/data/products";
import type { AppliedCoupon, CartLine, CartView, ShippingOption } from "@/lib/cart-mapping";
import { useCatalog } from "@/components/catalog/CatalogProvider";

/* The cart lives in WooCommerce (Phase 5). This context only mirrors the cart
   WooCommerce returns from /api/cart*: it never computes prices or totals.
   Changes are sent one at a time, in click order. */

const LEGACY_STORAGE_KEY = "100-peptides-cart-v1";

export interface CartItem {
  key: string;
  productId: string;
  /** WooCommerce id in the cart: variation id, or product id for simple products. */
  variantId: string;
  name: string;
  slug: string;
  image?: string;
  variantLabel: string;
  quantity: number;
  /** Unit price from WooCommerce. */
  price: number;
  /** Line subtotal from WooCommerce. */
  lineTotal: number;
  maxStock: number | null;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  hydrated: boolean;
  busy: boolean;
  error: string | null;
  clearError: () => void;
  addItem: (product: Product, variant: ProductVariant, quantity?: number) => Promise<boolean>;
  removeItem: (key: string) => Promise<boolean>;
  updateQuantity: (key: string, quantity: number) => Promise<boolean>;
  clearCart: () => Promise<boolean>;
  /** Choose one of the shipping rates WooCommerce offered. */
  selectShipping: (option: ShippingOption) => Promise<boolean>;
  /** WooCommerce validates the code and computes the discount. */
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: (code: string) => Promise<boolean>;
  /** Re-read the cart from WooCommerce (e.g. after an order). */
  refresh: () => Promise<boolean>;
  openCart: () => void;
  closeCart: () => void;
  subtotal: number;
  discount: number;
  savings: number;
  /** WooCommerce shipping for the cart, or null until WooCommerce has a rate. */
  shipping: number | null;
  /** Shipping rates WooCommerce offers for this cart; the selected one is charged. */
  shippingOptions: ShippingOption[];
  coupons: AppliedCoupon[];
  total: number;
  itemCount: number;
  remaining: number;
  freeShippingProgress: number;
  qualifiesForFreeShipping: boolean;
}
const CartContext = createContext<CartContextValue | null>(null);

export const CART_SETTINGS = {
  currency: "USD",
  /** Display only; must match the WooCommerce free-shipping minimum ($250, Free FedEx Ground). */
  freeShippingThreshold: 250,
};

export function formatCartMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CART_SETTINGS.currency,
  }).format(Number(value) || 0);
}

type ApiReply = { ok: true; cart: CartView } | { ok: false; error: string };

async function callCart(method: string, url: string, body?: unknown): Promise<ApiReply> {
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await response.json()) as ApiReply;
    if (data && typeof data === "object" && "ok" in data) return data;
  } catch {
    // fall through
  }
  return { ok: false, error: "The cart could not be reached. Please try again." };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const products = useCatalog();
  const [cart, setCart] = useState<CartView | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback((method: string, url: string, body?: unknown) => {
    setPending((n) => n + 1);
    const task = queue.current.then(async () => {
      const reply = await callCart(method, url, body);
      if (reply.ok) {
        setCart(reply.cart);
        setError(reply.cart.notices[0] ?? null);
      } else {
        setError(reply.error);
      }
      return reply.ok;
    });
    queue.current = task.catch(() => undefined);
    return task.finally(() => setPending((n) => n - 1));
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY); // pre-WooCommerce browser cart
    } catch {}
    void run("GET", "/api/cart").finally(() => setHydrated(true));
  }, [run]);

  const byWooId = useMemo(() => {
    const map = new Map<string, { product: Product; variant: ProductVariant }>();
    for (const product of products)
      for (const variant of product.variants ?? []) map.set(variant.id, { product, variant });
    return map;
  }, [products]);

  const items = useMemo<CartItem[]>(
    () =>
      (cart?.items ?? []).map((line: CartLine) => {
        const match = byWooId.get(line.id);
        const product = match?.product;
        return {
          key: line.key,
          productId: product?.id ?? line.id,
          variantId: line.id,
          name: line.name,
          slug: line.slug || product?.slug || "",
          image: line.image ?? product?.image,
          // Simple products carry no variation attributes in the Woo cart.
          variantLabel: line.variantLabel || match?.variant.label || "",
          quantity: line.quantity,
          price: line.price,
          lineTotal: line.lineTotal,
          maxStock: line.maxQuantity,
        };
      }),
    [cart, byWooId],
  );

  const addItem = useCallback(
    async (_product: Product, variant: ProductVariant, quantity = 1) => {
      const id = Number(variant?.id);
      if (!Number.isInteger(id) || id < 1) {
        setError("This product cannot be added right now.");
        return false;
      }
      setIsOpen(true);
      return run("POST", "/api/cart/items", {
        id,
        quantity: Math.min(99, Math.max(1, Math.floor(quantity) || 1)),
      });
    },
    [run],
  );

  const updateQuantity = useCallback(
    (key: string, quantity: number) =>
      run("PATCH", "/api/cart/items", {
        key,
        quantity: Math.min(99, Math.max(0, Math.floor(quantity) || 0)),
      }),
    [run],
  );
  const removeItem = useCallback((key: string) => run("DELETE", "/api/cart/items", { key }), [run]);
  const clearCart = useCallback(() => run("DELETE", "/api/cart"), [run]);
  const selectShipping = useCallback(
    (option: ShippingOption) =>
      run("POST", "/api/cart/shipping", { packageId: option.packageId, rateId: option.rateId }),
    [run],
  );
  const applyCoupon = useCallback(
    (code: string) => run("POST", "/api/cart/coupon", { code: code.trim() }),
    [run],
  );
  const removeCoupon = useCallback(
    (code: string) => run("DELETE", "/api/cart/coupon", { code }),
    [run],
  );
  const refresh = useCallback(() => run("GET", "/api/cart"), [run]);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const clearError = useCallback(() => setError(null), []);

  const subtotal = cart?.subtotal ?? 0;
  const shipping = cart?.shipping ?? null;
  const remaining = Math.max(0, CART_SETTINGS.freeShippingThreshold - subtotal);

  const value = useMemo(
    () => ({
      items,
      isOpen,
      hydrated,
      busy: pending > 0,
      error,
      clearError,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      selectShipping,
      applyCoupon,
      removeCoupon,
      refresh,
      openCart,
      closeCart,
      subtotal,
      discount: cart?.discount ?? 0,
      savings: cart?.savings ?? 0,
      shipping,
      shippingOptions: cart?.shippingOptions ?? [],
      coupons: cart?.coupons ?? [],
      total: cart?.total ?? 0,
      itemCount: cart?.itemCount ?? 0,
      remaining,
      freeShippingProgress: Math.min(100, (subtotal / CART_SETTINGS.freeShippingThreshold) * 100),
      qualifiesForFreeShipping: items.length > 0 && (shipping != null ? shipping === 0 : remaining <= 0),
    }),
    [items, isOpen, hydrated, pending, error, clearError, addItem, removeItem, updateQuantity, clearCart, selectShipping, applyCoupon, removeCoupon, refresh, openCart, closeCart, subtotal, cart, shipping, remaining],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside <CartProvider>.");
  return context;
}
