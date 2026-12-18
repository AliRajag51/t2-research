"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { ChevronDown, Tag, X } from "lucide-react";
import { formatCartMoney, useCart } from "@/context/CartContext";

/* Coupon, shipping, subtotal and total for the cart drawer. Every amount is
   printed exactly as WooCommerce returned it; nothing is computed here. */

function CouponField() {
  const { coupons, applyCoupon, removeCoupon, busy } = useCart();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const inputId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!code.trim() || busy) return;
    if (await applyCoupon(code)) setCode("");
  }

  return (
    <div className="border-b border-primary/15 pb-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-dark"
      >
        <span className="inline-flex items-center gap-2">
          <Tag size={16} strokeWidth={1.8} className="text-primary-dark" />
          Have a coupon?
        </span>
        <ChevronDown
          size={16}
          className={`text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            Coupon code
          </label>
          <input
            id={inputId}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            maxLength={60}
            autoComplete="off"
            placeholder="Coupon code"
            className="h-10 min-w-0 flex-1 rounded-full border border-primary/25 bg-white px-4 text-sm text-dark outline-none placeholder:text-muted focus:border-primary-dark"
          />
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="h-10 shrink-0 rounded-full bg-dark px-4 text-xs font-semibold text-white transition-opacity disabled:opacity-50 sm:text-sm"
          >
            Apply
          </button>
        </form>
      )}

      {coupons.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {coupons.map((coupon) => (
            <li
              key={coupon.code}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 py-1 pr-1 pl-3 text-xs font-semibold text-primary-dark uppercase"
            >
              {coupon.code}
              <button
                type="button"
                onClick={() => removeCoupon(coupon.code)}
                disabled={busy}
                aria-label={`Remove coupon ${coupon.code}`}
                className="grid size-5 place-items-center rounded-full hover:bg-primary/20"
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ShippingRows() {
  const { shippingOptions, shipping, selectShipping, busy } = useCart();
  const price = (value: number) => (value === 0 ? "FREE" : formatCartMoney(value));

  if (!shippingOptions.length) {
    return (
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-dark">Shipping</span>
        <span className="text-muted">
          {shipping == null ? "Calculated at checkout" : price(shipping)}
        </span>
      </div>
    );
  }

  if (shippingOptions.length === 1) {
    const [only] = shippingOptions;
    return (
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-dark">{only.name}</span>
        <span className="font-semibold text-dark tabular-nums">{price(only.price)}</span>
      </div>
    );
  }

  return (
    <fieldset className="space-y-1.5">
      <legend className="sr-only">Shipping method</legend>
      {shippingOptions.map((option) => (
        <label
          key={option.rateId}
          className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm transition-colors ${
            option.selected
              ? "border-primary-dark/40 bg-primary/5"
              : "border-transparent hover:bg-primary/5"
          }`}
        >
          <span className="flex items-center gap-2.5 text-dark">
            <input
              type="radio"
              name="cart-drawer-shipping"
              checked={option.selected}
              disabled={busy}
              onChange={() => {
                if (!option.selected) void selectShipping(option);
              }}
              className="size-4 accent-primary-dark"
            />
            {option.name}
          </span>
          <span className="font-semibold text-dark tabular-nums">{price(option.price)}</span>
        </label>
      ))}
    </fieldset>
  );
}

export default function CartSummary() {
  const { subtotal, savings, discount, total } = useCart();

  return (
    <div className="space-y-3">
      <CouponField />

      <ShippingRows />

      {discount > 0 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-dark">Discount</span>
          <span className="font-semibold text-primary-dark tabular-nums">
            −{formatCartMoney(discount)}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-dark">
          Subtotal
          {savings > 0 && (
            <span className="block text-xs font-medium text-primary-dark">
              Includes {formatCartMoney(savings)} bundle savings
            </span>
          )}
        </span>
        <span className="font-semibold text-dark tabular-nums">{formatCartMoney(subtotal)}</span>
      </div>

      <div className="flex items-end justify-between gap-3 border-t border-primary/15 pt-3">
        <span className="text-sm font-semibold text-dark">Total</span>
        <span className="font-heading text-2xl font-bold tracking-tight text-dark tabular-nums sm:text-[28px]">
          {formatCartMoney(total)}
        </span>
      </div>
    </div>
  );
}
