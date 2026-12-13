"use client";

import Image from "next/image";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { formatCartMoney, useCart } from "@/context/CartContext";

export default function CartSuggestions() {
  const products = useCatalog();
  const { items, addItem } = useCart();

  const inCart = new Set(items.map((item) => item.productId));

  const suggestions = products
    .filter((product) => product.active !== false && !inCart.has(product.id))
    .slice(0, 4);

  if (!suggestions.length)
    return (
      <p className="text-sm leading-relaxed text-muted">
        No additional products to suggest.
      </p>
    );

  return (
    <div className="flex flex-col gap-2.5">
      {suggestions.map((product) => {
        const variant =
          product.variants?.[product.defaultVariant ?? 0] ||
          product.variants?.[0];

        if (!variant) return null;

        const available =
          variant.inStock !== false &&
          (variant.stock == null || variant.stock > 0);

        return (
          <article
            key={product.id}
            className="group rounded-2xl border border-border bg-white p-2.5 shadow-[0_2px_6px_rgba(0,0,0,0.025)] transition-all duration-300 hover:border-primary/40 hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)]"
          >
            {/* Product Information */}
            <div className="flex items-center gap-2.5">
              {/* Product Image */}
              <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-surface ring-1 ring-black/5">
                {product.image && (
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="56px"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transform-none"
                  />
                )}
              </div>

              {/* Product Details */}
              <div className="min-w-0 flex-1">
                <h3
                  title={product.name}
                  className="line-clamp-2 font-heading text-sm leading-tight font-semibold text-secondary"
                >
                  {product.name}
                </h3>

                <p className="mt-1 font-sans text-xs font-medium text-muted">
                  {variant.label}
                </p>

                <p className="mt-1 font-sans text-sm leading-none font-semibold text-primary-dark tabular-nums">
                  {formatCartMoney(variant.price)}
                </p>
              </div>
            </div>

            {/* Add to Cart */}
            <button
              type="button"
              disabled={!available}
              onClick={() => addItem(product, variant, 1)}
              aria-label={`Add ${product.name} to cart`}
              className="btn-primary mt-2.5 h-9 w-full px-4 text-sm sm:h-10 sm:px-4"
            >
              {available ? "Add to Cart" : "Unavailable"}
            </button>
          </article>
        );
      })}
    </div>
  );
}
