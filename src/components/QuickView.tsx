"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import {
  BadgeCheck,
  Check,
  FlaskConical,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/data/products";
import {
  PACK_OPTIONS,
  getPackPrice,
  formatMoney,
} from "@/data/product-detail-config";

export default function QuickView({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { addItem } = useCart();
  const [cartError, setCartError] = useState("");
  const titleId = useId();
  const [selectedVariant, setSelectedVariant] = useState(
    product.defaultVariant ?? 0
  );
  const [selectedPack, setSelectedPack] = useState(1);
  const [quantity, setQuantity] = useState(1);

  const variant = product.variants[selectedVariant];

  const pack = PACK_OPTIONS.find((item) => item.quantity === selectedPack);
  const packSize = pack?.quantity ?? 1;

  const hasPrice = variant?.price != null;
  const unitPrice = hasPrice ? Number(variant.price) : 0;

  const bundleActive = Boolean(pack && packSize > 1 && quantity >= packSize);
  const discount = bundleActive ? (pack?.discountPercent ?? 0) : 0;

  const extraBottles = bundleActive ? quantity - packSize : 0;

  const totalPrice = bundleActive
    ? Math.round(
        (getPackPrice(unitPrice, packSize, discount) +
          extraBottles * unitPrice) *
          100
      ) / 100
    : Math.round(quantity * unitPrice * 100) / 100;

  const stock =
    variant?.stock == null ? Infinity : Math.max(0, Number(variant.stock));

  const inStock = variant?.inStock !== false && stock > 0 && quantity <= stock;

  const canAdd =
    hasPrice && Number.isFinite(unitPrice) && unitPrice >= 0 && inStock;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  useEffect(() => {
    setQuantity(packSize);
  }, [selectedVariant, packSize]);

  const handleAddToCart = () => {
    if (!canAdd) return;

    try {
      setCartError("");

      if (bundleActive) {
        addItem(product, variant, 1, { packSize });

        if (extraBottles > 0) {
          addItem(product, variant, extraBottles, { packSize: 1 });
        }
      } else {
        addItem(product, variant, quantity, { packSize: 1 });
      }

      onClose();
    } catch (error) {
      setCartError(
        error instanceof Error
          ? error.message
          : "Unable to add product to cart."
      );
    }
  };

  /* What the bundle saves versus buying the same vials one at a time. */
  const savings = bundleActive
    ? Math.max(0, Math.round((quantity * unitPrice - totalPrice) * 100) / 100)
    : 0;

  const highlights = [
    { icon: BadgeCheck, label: "5X Tested" },
    { icon: ShieldCheck, label: "≥99% Purity" },
    { icon: Truck, label: "Same-Day Dispatch" },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-secondary/55 backdrop-blur-md sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="quickview-panel relative max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-t-[24px] border sm:max-h-[95dvh] sm:rounded-[28px] sm:rounded-tr-[10px] border-white/70 bg-white shadow-[0_40px_90px_-30px_rgba(0,60,80,0.55)]"
      >
        {/* Cyan top accent */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 z-20 h-1 bg-linear-to-r from-primary-light via-primary to-primary-dark"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="group absolute top-3 right-3 z-30 flex size-9 sm:top-4 sm:right-4 sm:size-10 items-center justify-center rounded-full border border-primary/20 bg-white/90 text-secondary shadow-sm backdrop-blur transition-colors duration-300 hover:bg-secondary hover:text-white"
        >
          <X
            size={19}
            className="transition-transform duration-300 group-hover:rotate-90"
          />
        </button>

        <div className="grid md:grid-cols-[44%_minmax(0,1fr)]">
          {/* =====================  PRODUCT IMAGE  ===================== */}
          <div className="relative hidden p-3 sm:block md:p-4 md:pr-0">
            <div className="relative isolate flex min-h-56 overflow-hidden rounded-[22px] bg-accent-light sm:min-h-[360px] md:h-full md:min-h-[480px]">
              {product.image ? (
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 460px"
                  className="object-cover"
                />
              ) : (
                <FlaskConical
                  size={85}
                  strokeWidth={1}
                  className="m-auto text-primary/30"
                />
              )}

              {/* Soft cyan glow at the bottom so the chips read clearly */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-secondary/60 via-secondary/20 to-transparent"
              />

              <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 font-sans text-[10px] font-bold tracking-[0.12em] text-primary-dark uppercase shadow-sm backdrop-blur">
                <FlaskConical size={13} />
                Research Use Only
              </span>

              <ul className="absolute inset-x-3 bottom-3 flex flex-wrap gap-1.5">
                {highlights.map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-secondary/35 px-2.5 py-1 font-sans text-[11px] font-semibold text-white backdrop-blur-md"
                  >
                    <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* =====================  DETAILS  ===================== */}
          <div className="flex min-w-0 flex-col p-4 pt-5 sm:p-6 md:p-8">
            <div className="flex items-center gap-3.5 pr-11 sm:block sm:pr-12">
              {/* Phone-only thumbnail (the big image is hidden on phones) */}
              <div className="relative size-[84px] shrink-0 overflow-hidden rounded-2xl bg-accent-light ring-1 ring-primary/15 sm:hidden">
                {product.image ? (
                  <Image
                    src={product.image}
                    alt=""
                    fill
                    sizes="84px"
                    className="object-cover"
                  />
                ) : (
                  <FlaskConical
                    size={34}
                    strokeWidth={1.2}
                    className="m-auto mt-6 text-primary/30"
                  />
                )}
              </div>

              <div className="min-w-0">
                <p className="font-sans text-[10px] font-bold tracking-[0.18em] text-primary-dark uppercase sm:text-[11px] sm:tracking-[0.2em]">
                  T² Research Labs
                  <span className="hidden sm:inline">
                    {product.category ? ` · ${product.category}` : ""}
                  </span>
                </p>

                <h2
                  id={titleId}
                  className="mt-1 font-heading text-[23px] leading-[1.05] font-bold tracking-[-0.045em] text-secondary sm:mt-1.5 sm:text-[34px]"
                >
                  {product.name}
                </h2>

                {hasPrice && (
                  <p className="mt-1 flex items-baseline gap-1.5 font-sans sm:mt-2">
                    <span className="font-heading text-lg font-bold text-secondary sm:text-xl">
                      {formatMoney(unitPrice)}
                    </span>
                    <span className="text-xs text-muted sm:text-sm">
                      per vial
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* Phone-only highlights row */}
            <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 sm:hidden">
              {highlights.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-primary-dark"
                >
                  <Icon size={12} strokeWidth={2.2} aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>

            {/* Strength — segmented control */}
            <div className="mt-4 flex items-center gap-3 sm:mt-5 sm:block">
              <span className="block shrink-0 font-sans text-[11px] font-bold tracking-[0.16em] text-muted uppercase sm:mb-2">
                Strength
              </span>

              <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-surface p-1 ring-1 ring-border">
                {product.variants.map((item, index) => {
                  const selected = selectedVariant === index;

                  return (
                    <button
                      key={item.id || index}
                      type="button"
                      disabled={item.inStock === false}
                      onClick={() => setSelectedVariant(index)}
                      aria-pressed={selected}
                      className={`inline-flex h-8 items-center justify-center rounded-xl px-3.5 font-sans sm:h-9 sm:px-4 text-[13px] font-semibold whitespace-nowrap transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark disabled:cursor-not-allowed disabled:opacity-40 ${
                        selected
                          ? "bg-white text-primary-dark shadow-[0_2px_8px_rgba(0,127,156,0.18)] ring-1 ring-primary/40"
                          : "text-secondary/70 hover:text-secondary"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bundle & Save — selectable tiles */}
            <div className="mt-4 sm:mt-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="font-sans text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
                  Bundle &amp; Save
                </span>
                <span className="font-sans text-[11px] font-medium text-muted">
                  Up to 20% off
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {PACK_OPTIONS.map((item, index) => {
                  const selected = selectedPack === item.quantity;
                  const unavailable =
                    variant?.inStock === false || item.quantity > stock;
                  const vialCount = Math.min(item.quantity, 3);

                  const discountedUnitPrice =
                    Math.round(
                      unitPrice * (1 - item.discountPercent / 100) * 100
                    ) / 100;

                  return (
                    <button
                      key={item.quantity}
                      type="button"
                      disabled={unavailable}
                      aria-pressed={selected}
                      onClick={() => setSelectedPack(item.quantity)}
                      className={`group relative flex min-w-0 items-center gap-2 rounded-xl border p-2 pr-2 text-left sm:gap-3 sm:rounded-2xl sm:p-2.5 sm:pr-3 transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-40 ${
                        selected
                          ? "border-primary bg-linear-to-br from-primary/10 to-white shadow-[0_8px_20px_-12px_rgba(13,195,234,0.8)]"
                          : "border-border bg-white enabled:hover:border-primary/50"
                      }`}
                    >
                      {/* Radio dot */}
                      <span
                        aria-hidden="true"
                        className={`hidden size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:flex ${
                          selected
                            ? "border-primary bg-primary text-white"
                            : "border-primary/30 bg-white text-transparent"
                        }`}
                      >
                        <Check size={11} strokeWidth={3.5} />
                      </span>

                      {/* Mini vial stack */}
                      <span className="relative hidden h-11 w-10 shrink-0 sm:block">
                        {Array.from({ length: vialCount }, (_, vialIndex) => (
                          <span
                            key={vialIndex}
                            className="absolute bottom-0 h-full w-5"
                            style={{
                              left: `${vialIndex * 9}px`,
                              zIndex: vialCount - vialIndex,
                            }}
                          >
                            <Image
                              src="/assets-t/pack.png"
                              alt=""
                              fill
                              sizes="20px"
                              className="object-contain object-bottom drop-shadow-sm"
                            />
                          </span>
                        ))}
                      </span>

                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-heading text-[13px] leading-tight font-bold text-secondary sm:text-sm">
                          {item.label}
                        </span>
                        <span className="mt-0.5 font-sans text-[11px] text-muted sm:text-xs">
                          <strong className="font-semibold text-secondary">
                            {formatMoney(discountedUnitPrice)}
                          </strong>{" "}
                          / vial
                        </span>
                      </span>

                      <span
                        className={`shrink-0 rounded-lg px-1.5 py-1 font-heading text-[10px] font-bold sm:px-2 sm:text-[11px] ${
                          index === PACK_OPTIONS.length - 1
                            ? "bg-primary text-white"
                            : "bg-primary/12 text-primary-dark"
                        }`}
                      >
                        −{item.discountPercent}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Add to cart */}
            <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-border bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-6 sm:pb-0 sm:backdrop-blur-none">
              <div className="flex w-full min-w-0 items-center gap-2 sm:gap-3">
                <div className="flex h-12 shrink-0 items-center rounded-full bg-surface px-1 ring-1 ring-border">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-secondary transition-colors duration-300 hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Minus size={15} />
                  </button>

                  <span className="w-7 text-center font-heading text-sm font-bold text-secondary">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(stock, q + 1))}
                    disabled={variant?.inStock === false || quantity >= stock}
                    aria-label="Increase quantity"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-secondary transition-colors duration-300 hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!canAdd}
                  className="btn-primary h-12 min-w-0 flex-1 gap-3 px-4 sm:h-12 sm:px-5"
                >
                  {!inStock ? (
                    "Out of Stock"
                  ) : !hasPrice ? (
                    "Unavailable"
                  ) : (
                    <>
                      <ShoppingBag size={17} aria-hidden="true" />
                      <span>Add to Cart</span>

                      <span
                        className="h-4 w-px bg-white/40"
                        aria-hidden="true"
                      />

                      <span className="font-semibold">
                        {formatMoney(totalPrice)}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <p className="mt-2 flex min-h-5 items-center justify-center gap-1.5 font-sans text-[11px] text-muted sm:mt-3 sm:text-xs">
                {savings > 0 ? (
                  <span className="font-semibold text-primary-dark">
                    You save {formatMoney(savings)} with this bundle
                  </span>
                ) : (
                  <>
                    <ShieldCheck
                      size={13}
                      className="text-primary-dark"
                      aria-hidden="true"
                    />
                    Secure checkout · For laboratory research use only
                  </>
                )}
              </p>

              {cartError && (
                <p role="alert" className="mt-2 text-xs text-red-600">
                  {cartError}
                </p>
              )}
            </div>
          </div>
        </div>

        <style jsx>{`
          .quickview-panel {
            animation: quickviewIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) both;
          }

          @keyframes quickviewIn {
            from {
              opacity: 0;
              transform: translateY(16px) scale(0.98);
            }
            to {
              opacity: 1;
              transform: none;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .quickview-panel {
              animation: none;
            }
          }
        `}</style>
      </section>
    </div>
  );
}
