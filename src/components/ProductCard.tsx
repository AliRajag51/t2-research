"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, Eye, FlaskConical } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/data/products";

const MAX_VISIBLE_VARIANTS = 2;

const formatPrice = (price: number) => {
  if (price == null || !Number.isFinite(Number(price))) {
    return null;
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(price));
};

export default function ProductCard({
  product,
  onQuickView,
}: {
  product: Product;
  onQuickView?: (product: Product) => void;
}) {
  const [selectedVariant, setSelectedVariant] = useState(
    product.defaultVariant ?? 0
  );

  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  const { addItem } = useCart();

  const variants = product.variants ?? [];
  const variant = variants[selectedVariant];

  const inStock =
    variant?.inStock !== false &&
    (variant?.stock == null || Number(variant.stock) > 0);

  const hasPrice =
    variant?.price != null && Number.isFinite(Number(variant.price));

  const canAdd = Boolean(variant && inStock && hasPrice);

  // Always include selected dosage in the visible list.
  const visibleIndices = Array.from(
    { length: Math.min(MAX_VISIBLE_VARIANTS, variants.length) },
    (_, index) => index
  );

  if (
    selectedVariant >= MAX_VISIBLE_VARIANTS &&
    visibleIndices.length === MAX_VISIBLE_VARIANTS
  ) {
    visibleIndices[MAX_VISIBLE_VARIANTS - 1] = selectedVariant;
  }

  const hiddenCount = Math.max(0, variants.length - MAX_VISIBLE_VARIANTS);

  const handleAddToCart = () => {
    if (!canAdd || adding) return;

    try {
      setAdding(true);
      setError("");

      addItem(product, variant, 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add to cart.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-border/80 bg-white p-2 transition-[border-color,box-shadow] duration-500 hover:border-primary/40 hover:shadow-[0_4px_24px_rgba(0,0,0,0.05)] sm:p-2.5">
      {/* Product Image */}
      <div className="relative aspect-square overflow-hidden rounded-xl bg-surface">
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="relative block size-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        >
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transform-none"
            />
          ) : (
            <div className="flex size-full items-center justify-center">
              <FlaskConical
                size={44}
                className="text-primary/40"
                strokeWidth={1.2}
              />
            </div>
          )}
        </Link>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)]"
        />

        {/* Quick View — Unchanged */}
        <button
          type="button"
          onClick={() => onQuickView?.(product)}
          aria-label={`Quick view ${product.name}`}
          className="absolute top-2 right-2 z-20 flex size-7 items-center justify-center rounded-full border border-white/80 bg-white/90 text-secondary shadow-sm backdrop-blur-md transition-all duration-300 hover:border-primary hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:size-8"
        >
          <Eye size={15} strokeWidth={1.7} />
        </button>
      </div>

      {/* Product Content */}
      <div className="flex min-w-0 flex-1 flex-col px-1.5 pt-3 pb-1.5 sm:px-2.5 sm:pt-4 sm:pb-2.5">
        {/* Product Name */}
        <Link
          href={`/products/${product.slug}`}
          className="block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <h3 className="line-clamp-2 font-heading text-base leading-snug font-bold text-secondary transition-colors duration-300 hover:text-primary-dark md:text-lg">
            {product.name}
          </h3>
        </Link>

        {/* Variants — Unchanged */}
        <div className="mt-2 min-h-9">
          {variants.length > 1 ? (
            <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
              {visibleIndices.map((index) => {
                const item = variants[index];
                const selected = selectedVariant === index;

                const unavailable =
                  item.inStock === false ||
                  (item.stock != null && Number(item.stock) < 1);

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={unavailable}
                    onClick={() => {
                      setSelectedVariant(index);
                      setError("");
                    }}
                    aria-pressed={selected}
                    title={item.label}
                    className={`inline-flex h-[30px] min-w-0 shrink-0 items-center justify-center rounded-full border px-2.5 text-xs leading-none font-semibold whitespace-nowrap transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark sm:h-8 sm:px-3 sm:text-[13px] ${selected ? "border-secondary bg-secondary text-white shadow-sm" : "border-primary/20 bg-white text-dark hover:border-secondary/50 hover:bg-primary/5"} ${unavailable ? "cursor-not-allowed opacity-40" : ""}`}
                  >
                    {item.label}
                  </button>
                );
              })}

              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => onQuickView?.(product)}
                  aria-label={`View ${hiddenCount} more variants of ${product.name}`}
                  className="inline-flex h-[30px] min-w-0 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-surface px-2.5 text-xs leading-none font-semibold whitespace-nowrap text-muted transition-all duration-300 hover:border-secondary/50 hover:bg-primary/5 hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark sm:h-8 sm:px-3 sm:text-[13px]"
                >
                  +{hiddenCount}
                  <span className="ml-1 hidden sm:inline">more</span>
                </button>
              )}
            </div>
          ) : (
            <span className="inline-flex h-[30px] items-center justify-center rounded-full border border-secondary bg-secondary px-2.5 text-xs leading-none font-semibold whitespace-nowrap text-white shadow-sm sm:h-8 sm:px-3 sm:text-[13px]">
              {variant?.label ?? "Standard"}
            </span>
          )}
        </div>

        {/* Price and Add to Cart */}
        <div className="mt-auto pt-2">
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            {/* Pricing */}
            <div className="flex min-w-0 flex-col gap-1">
              <span className="font-sans text-lg leading-none font-semibold text-secondary tabular-nums sm:text-xl">
                {hasPrice ? formatPrice(variant.price) : "Price pending"}
              </span>

              {hasPrice &&
                variant.compareAt != null &&
                Number(variant.compareAt) > Number(variant.price) && (
                  <span className="font-sans text-xs text-muted line-through tabular-nums sm:text-sm">
                    {formatPrice(variant.compareAt)}
                  </span>
                )}
            </div>

            {/* Add to Cart */}
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAdd || adding}
              aria-label={`Add ${product.name} to cart`}
              className="btn-primary h-11! w-full shrink-0 gap-2 px-6! py-2.5! text-sm sm:w-auto max-sm:h-10! max-sm:px-4! max-sm:text-xs"
            >
              {adding ? (
                <span className="flex items-center gap-2">
                  <span
                    className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                  Adding...
                </span>
              ) : (
                <>
                  <span>
                    {!inStock
                      ? "Out of Stock"
                      : !hasPrice
                        ? "Unavailable"
                        : "Add to Cart"}
                  </span>
                  <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
                </>
              )}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
