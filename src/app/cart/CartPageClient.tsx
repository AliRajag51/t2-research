"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  LockKeyhole,
  Trash2,
  ChevronRight,
  Sparkles,
} from "lucide-react";

import { formatCartMoney, useCart } from "@/context/CartContext";
import CartLineItem from "@/components/cart/CartLineItem";
import FreeShippingProgress from "@/components/cart/FreeShippingProgress";

function EmptyCart() {
  return (
    <div className="relative isolate flex min-h-[320px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-primary/20 bg-accent-light px-5 py-10 text-center">
      <div
        aria-hidden="true"
        className="hero-background-grid pointer-events-none absolute inset-0 -z-10"
      />

      <ShoppingBag size={48} strokeWidth={1.2} className="mb-5 text-primary" />

      <h2 className="font-heading text-2xl font-bold tracking-tight text-secondary sm:text-3xl">
        Your cart is empty.
      </h2>

      <p className="mt-3 max-w-sm font-sans text-sm leading-relaxed text-muted">
        Discover our collection of research compounds and find what you need for
        your next research project.
      </p>

      <Link href="/shop" className="btn-primary group mt-6">
        Explore Products
        <ArrowRight size={17} strokeWidth={1.7} />
      </Link>
    </div>
  );
}

const CHECKOUT_NOTICES = {
  empty: "Your cart is empty, so there is nothing to check out yet.",
  unavailable: "Checkout is unavailable right now. Please try again in a moment.",
} as const;

export type CheckoutNotice = keyof typeof CHECKOUT_NOTICES;

export default function CartPageClient({ notice }: { notice?: CheckoutNotice }) {
  const { items, itemCount, subtotal, savings, discount, shipping, total, hydrated, clearCart } = useCart();

  const hasItems = hydrated && items.length > 0;

  return (
    <main className="min-h-screen bg-white pt-6 sm:pt-8 pb-12 lg:pb-16">
      {/* Page Header */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex items-center gap-2 font-sans text-xs text-muted">
              <li>
                <Link href="/" className="transition-colors hover:text-primary">
                  Home
                </Link>
              </li>

              <li>
                <ChevronRight size={13} />
              </li>

              <li aria-current="page" className="font-semibold text-primary">
                Shopping Cart
              </li>
            </ol>
          </nav>

          {/* Heading */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="section-heading">
                  Your <span className="text-primary">Cart.</span>
                </h1>

                {hydrated && (
                  <span className="rounded-full bg-accent px-3 py-1.5 font-sans text-xs font-semibold text-primary">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </span>
                )}
              </div>

              <p className="mt-2 font-sans text-sm text-muted">
                Review your selected research compounds.
              </p>
            </div>

            <Link
              href="/shop"
              className="group inline-flex items-center gap-2 font-sans text-sm font-semibold text-primary transition-colors hover:text-secondary"
            >
              <ArrowLeft
                size={16}
                className="transition-transform duration-300 group-hover:-translate-x-1"
              />
              Continue Shopping
            </Link>
          </div>
        </div>
      </section>

      {notice && (
        <div className="px-4 pt-5 sm:px-6 lg:px-8">
          <p
            role="alert"
            className="mx-auto max-w-7xl rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-sans text-sm text-red-700"
          >
            {CHECKOUT_NOTICES[notice]}
          </p>
        </div>
      )}

      {/* Cart Content */}
      <section className="px-4 pt-7 sm:px-6 lg:px-8 lg:pt-9">
        <div className="mx-auto max-w-7xl">
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-10">
            {/* Cart Products */}
            <section aria-label="Shopping cart items" className="min-w-0">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2 className="font-heading text-xl font-bold tracking-tight text-secondary">
                  Selected Products
                </h2>

                {hasItems && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="inline-flex cursor-pointer items-center gap-2 font-sans text-xs font-medium text-muted transition-colors hover:text-red-500"
                  >
                    <Trash2 size={15} strokeWidth={1.7} />
                    Clear Cart
                  </button>
                )}
              </div>

              {!hydrated ? (
                <div
                  role="status"
                  className="flex min-h-[280px] items-center justify-center rounded-2xl border border-border bg-surface font-sans text-sm text-muted"
                >
                  Loading your cart...
                </div>
              ) : hasItems ? (
                <div className="overflow-hidden rounded-2xl border border-border bg-white px-4 sm:px-6">
                  {items.map((item) => (
                    <CartLineItem key={item.key} item={item} />
                  ))}
                </div>
              ) : (
                <EmptyCart />
              )}
            </section>

            {/* Order Summary */}
            <aside
              aria-label="Order summary"
              className="min-w-0 lg:sticky lg:top-[calc(var(--header-offset,96px)+16px)]"
            >
              <div className="overflow-hidden rounded-2xl border border-primary/15 bg-accent-light">
                {/* Summary Header */}
                <div className="relative isolate overflow-hidden bg-linear-to-r from-primary-light via-primary to-primary-light px-6 py-5 text-white">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)] bg-size-[30px_30px]"
                  />

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-heading text-xl font-bold tracking-tight">
                        Order Summary
                      </h2>

                      <p className="mt-1 font-sans text-xs text-white/80">
                        Review your order details.
                      </p>
                    </div>

                    <ShoppingBag
                      size={28}
                      strokeWidth={1.3}
                      className="text-white/90"
                    />
                  </div>
                </div>

                {/* Summary Content */}
                <div className="p-5 sm:p-6">
                  {/* Shipping Progress */}
                  <div className="border-b border-primary/10 pb-5">
                    <FreeShippingProgress />
                  </div>

                  {/* Price Breakdown */}
                  <div className="space-y-3.5 py-5 font-sans text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted">Subtotal</span>

                      <span className="font-semibold text-secondary">
                        {formatCartMoney(subtotal)}
                      </span>
                    </div>

                    {savings > 0 && (
                      <div className="flex items-center justify-between gap-4 text-primary">
                        <span className="flex items-center gap-2 font-medium">
                          <Sparkles size={15} strokeWidth={1.7} />
                          Bundle Savings (included)
                        </span>

                        <span className="font-semibold">
                          {formatCartMoney(savings)}
                        </span>
                      </div>
                    )}

                    {discount > 0 && (
                      <div className="flex items-center justify-between gap-4 text-primary">
                        <span className="flex items-center gap-2 font-medium">
                          <Sparkles size={15} strokeWidth={1.7} />
                          Discount
                        </span>

                        <span className="font-semibold">
                          -{formatCartMoney(discount)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted">Shipping</span>

                      {shipping == null ? (
                        <span className="text-right text-xs text-muted">
                          Calculated at checkout
                        </span>
                      ) : (
                        <span className="font-semibold text-secondary">
                          {shipping === 0 ? "FREE" : formatCartMoney(shipping)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted">Taxes</span>

                      <span className="text-right text-xs text-muted">
                        Calculated at checkout
                      </span>
                    </div>
                  </div>

                  {/* Estimated Total */}
                  <div className="flex items-center justify-between gap-4 border-t border-dashed border-primary/25 pt-5">
                    <span className="font-heading text-lg font-bold text-secondary">
                      Estimated Total
                    </span>

                    <strong className="font-heading text-3xl font-bold tracking-tight text-primary">
                      {formatCartMoney(shipping == null ? subtotal : total)}
                    </strong>
                  </div>

                  {/* Checkout Button */}
                  {/* A full navigation when checking out: the route hands the cart to WooCommerce's checkout on WordPress. */}
                  <a
                    href={hasItems ? "/api/checkout" : "/shop"}
                    className="btn-primary group mt-6 w-full justify-center"
                  >
                    {hasItems ? "Proceed to Checkout" : "Explore Products"}

                    <ArrowRight
                      size={17}
                      strokeWidth={1.8}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </a>

                  {/* Secure Note */}
                  <p className="mt-4 flex items-center justify-center gap-2 font-sans text-[11px] text-muted">
                    <LockKeyhole size={13} strokeWidth={1.7} />
                    Secure checkout · Research use only
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
