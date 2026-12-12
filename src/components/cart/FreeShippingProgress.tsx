"use client";

import { Truck, Check, PackageCheck } from "lucide-react";
import { CART_SETTINGS, formatCartMoney, useCart } from "@/context/CartContext";

export default function FreeShippingProgress({
  compact = false,
  additionalAmount = 0,
}: {
  compact?: boolean;
  additionalAmount?: number;
}) {
  const {
    remaining: cartRemaining,
    freeShippingProgress,
    qualifiesForFreeShipping: cartQualifies,
  } = useCart();

  const threshold = CART_SETTINGS.freeShippingThreshold;

  const remaining = Math.max(0, cartRemaining - additionalAmount);

  const qualifiesForFreeShipping = cartQualifies || remaining === 0;

  const progress = Math.max(
    0,
    Math.min(100, freeShippingProgress + (additionalAmount / threshold) * 100)
  );

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border transition-colors duration-500 ${
        qualifiesForFreeShipping
          ? "border-primary/30 bg-accent"
          : "border-border bg-accent-light"
      } ${compact ? "p-3.5" : "p-5"}`}
    >
      {/* Shipping Status */}
      <div className="flex items-center gap-3">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-all duration-500 ${
            qualifiesForFreeShipping
              ? "bg-secondary text-white"
              : "bg-primary/15 text-primary-dark"
          }`}
        >
          {qualifiesForFreeShipping ? (
            <PackageCheck size={22} strokeWidth={1.7} />
          ) : (
            <Truck size={22} strokeWidth={1.7} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-sm font-bold text-secondary sm:text-base">
            {qualifiesForFreeShipping
              ? "Free Shipping Unlocked!"
              : "Your Free Shipping Journey"}
          </h3>

          <p className="mt-0.5 font-sans text-sm leading-snug text-muted">
            {qualifiesForFreeShipping ? (
              "Your order qualifies for free shipping."
            ) : (
              <>
                Add{" "}
                <strong className="font-bold text-primary-dark">
                  {formatCartMoney(remaining)}
                </strong>{" "}
                more to unlock free shipping.
              </>
            )}
          </p>
        </div>
      </div>

      {/* Shipping Progress Track */}
      <div className="relative mt-5 pr-2">
        <div
          role="progressbar"
          aria-label="Free shipping progress"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative h-2.5 rounded-full bg-primary/15 shadow-[inset_0_1px_3px_rgba(0,0,0,0.06)]"
        >
          {/* Progress Fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-primary-dark to-primary shadow-[inset_0_1px_2px_rgba(255,255,255,0.35)] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />

          {/* Moving Truck */}
          {!qualifiesForFreeShipping && (
            <div
              aria-hidden="true"
              className="absolute top-1/2 z-10 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary text-secondary shadow-sm transition-[left] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                left: `clamp(14px, ${progress}%, calc(100% - 28px))`,
              }}
            >
              <Truck size={14} strokeWidth={2} />
            </div>
          )}

          {/* Destination Marker */}
          <span
            aria-hidden="true"
            className={`absolute top-1/2 right-0 z-20 flex size-7 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white shadow-sm transition-colors duration-500 ${
              qualifiesForFreeShipping
                ? "bg-secondary text-white"
                : "bg-white text-primary-dark ring-1 ring-primary/20"
            }`}
          >
            {qualifiesForFreeShipping ? (
              <Check size={15} strokeWidth={2.5} />
            ) : (
              <PackageCheck size={15} strokeWidth={1.8} />
            )}
          </span>
        </div>
      </div>

      {/* Shipping Details */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="font-sans text-xs font-medium text-muted">
          Before taxes
        </span>

        <span className="font-sans text-sm font-semibold text-secondary tabular-nums">
          {formatCartMoney(CART_SETTINGS.freeShippingThreshold)}
          <span className="ml-1.5 text-xs font-medium text-muted">Goal</span>
        </span>
      </div>
    </div>
  );
}
