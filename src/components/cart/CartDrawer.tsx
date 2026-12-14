"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ShoppingBag, ArrowUpRight, Trash2, X } from "lucide-react";
import { formatCartMoney, useCart } from "@/context/CartContext";
import CartLineItem from "./CartLineItem";
import CartSuggestions from "./CartSuggestions";
import FreeShippingProgress from "./FreeShippingProgress";

export default function CartDrawer() {
  const { isOpen, closeCart, clearCart, items, itemCount, subtotal, savings, hydrated, error, clearError } =
    useCart();

  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const originalOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();

      if (event.key !== "Tab") return;

      const focusables = [
        ...(dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]'
        ) || []),
      ].filter((element) => element.getClientRects().length > 0);

      if (!focusables.length) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;

      document.removeEventListener("keydown", onKeyDown);

      previouslyFocusedRef.current?.focus?.();
    };
  }, [isOpen, closeCart]);

  if (!hydrated) return null;

  return (
    <div
      className={`fixed inset-0 z-[200] ${
        isOpen ? "visible" : "pointer-events-none invisible"
      }`}
      aria-hidden={!isOpen}
      inert={!isOpen}
    >
      {/* Background Overlay */}
      <button
        type="button"
        tabIndex={-1}
        onClick={closeCart}
        aria-label="Close cart"
        className={`absolute inset-0 cursor-default bg-dark/50 backdrop-blur-[4px] transition-opacity duration-500 ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Cart Drawer */}
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className={`absolute inset-y-0 right-0 flex w-full max-w-[630px] flex-col bg-white shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* =====================================
            CART HEADER
        ===================================== */}

        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-primary/15 bg-linear-to-r from-white to-primary/5 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Cart Icon */}
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-primary/10 text-primary-dark sm:size-12">
              <ShoppingBag size={21} strokeWidth={1.7} />
            </span>

            <div className="min-w-0">
              <h2
                id="cart-drawer-title"
                className="font-heading text-xl font-bold tracking-tight whitespace-nowrap text-dark sm:text-2xl"
              >
                Research Cart
              </h2>

              <p className="mt-0.5 text-xs text-muted">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </p>
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex shrink-0 items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => clearCart()}
                aria-label="Clear all items from cart"
                className="group inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-semibold whitespace-nowrap text-red-600 transition-colors duration-300 hover:border-red-300 hover:bg-red-100 sm:px-3 sm:text-xs"
              >
                <Trash2 size={14} strokeWidth={1.8} />
                Clear Cart
              </button>
            )}

            <button
              ref={closeRef}
              type="button"
              onClick={closeCart}
              aria-label="Close cart drawer"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-primary/15 bg-white text-dark transition-all duration-300 hover:rotate-90 hover:bg-primary-dark hover:text-white sm:size-10"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="flex shrink-0 items-start justify-between gap-3 border-b border-red-100 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 sm:px-6"
          >
            <span>{error}</span>
            <button type="button" onClick={clearError} className="shrink-0 underline">
              Dismiss
            </button>
          </div>
        )}

        {/* =====================================
            CART BODY
        ===================================== */}

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)]">
          {/* Product Suggestions */}
          <aside
            aria-label="Also available"
            className="hidden min-h-0 overflow-y-auto border-r border-primary/10 bg-primary/2 p-3 lg:block"
          >
            <p className="font-heading mb-3 px-1 text-sm font-semibold text-dark">
              You May Also Like
            </p>

            <CartSuggestions />
          </aside>

          {/* Cart Contents */}
          <div className="flex min-h-0 min-w-0 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pt-4 pb-6 sm:px-5">
              <FreeShippingProgress compact />

              {!items.length ? (
                /* Empty Cart */
                <div className="flex min-h-72 flex-col items-center justify-center px-3 text-center">
                  <h3 className="font-heading mt-6 text-xl font-semibold text-dark">
                    Your cart is empty.
                  </h3>

                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
                    Explore our research collection and discover compounds for
                    your laboratory.
                  </p>

                  <button
                    type="button"
                    onClick={closeCart}
                    className="btn-primary mt-6"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                /* Cart Items */
                <div className="mt-3">
                  {items.map((item) => (
                    <CartLineItem
                      key={item.key}
                      item={item}
                      onNavigate={closeCart}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* =====================================
                CART FOOTER
            ===================================== */}

            <footer className="shrink-0 border-t border-primary/15 bg-linear-to-b from-white to-primary/5 px-3.5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] shadow-[0_-8px_25px_rgba(0,0,0,0.03)] sm:px-5">
              {/* Subtotal */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-dark">Subtotal</p>
                  {savings > 0 && (
                    <p className="text-xs font-medium text-primary-dark">
                      Includes {formatCartMoney(savings)} bundle savings
                    </p>
                  )}
                </div>

                <span className="font-heading text-xl font-bold tracking-tight text-primary-dark sm:text-2xl">
                  {formatCartMoney(subtotal)}
                </span>
              </div>

              {/* Cart Actions */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
                <Link
                  href="/cart"
                  onClick={closeCart}
                  className="flex h-11 items-center justify-center rounded-full border border-primary/25 bg-white px-3 text-center text-xs font-semibold whitespace-nowrap text-primary-dark transition-all duration-300 hover:border-primary-dark hover:bg-primary/2 sm:text-sm"
                >
                  View Cart
                </Link>

                {items.length > 0 ? (
                  <a
                    href="/api/checkout"
                    onClick={closeCart}
                    className="btn-primary h-11 min-w-0 px-3 text-xs sm:h-11 sm:px-4 sm:text-sm"
                  >
                    Proceed to Checkout
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="btn-primary h-11 min-w-0 px-3 text-xs sm:h-11 sm:px-4 sm:text-sm"
                  >
                    Proceed to Checkout
                  </button>
                )}
              </div>
            </footer>
          </div>
        </div>
      </aside>
    </div>
  );
}
