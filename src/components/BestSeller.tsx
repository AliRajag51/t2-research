"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Marquee from "react-fast-marquee";
import { FlaskConical } from "lucide-react";

import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { Product } from "@/data/products";

import { useCart } from "@/context/CartContext";

function formatPrice(value?: number) {
  if (value == null || !Number.isFinite(Number(value))) {
    return null;
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value));
}

function ShowcaseCard({ product }: { product: Product }) {
  const { addItem, openCart } = useCart();

  const variants = product.variants || [];

  const variant = variants[product.defaultVariant ?? 0] || variants[0];

  const price = variant?.price ?? product.price;
  const compareAt = variant?.compareAt ?? product.compareAt;

  const hasDiscount =
    price != null && compareAt != null && Number(compareAt) > Number(price);

  const isUnavailable =
    !variant ||
    variant.inStock === false ||
    (variant.stock != null && Number(variant.stock) < 1);

  const handleAddToCart = () => {
    if (isUnavailable || !variant) return;

    addItem(product, variant, 1);
    openCart();
  };

  return (
    <article className="mx-1.5 h-full w-[190px] shrink-0 sm:mx-2 sm:w-[230px] lg:mx-2.5 lg:w-[270px] xl:mx-3 xl:w-[285px]">
      <button
        type="button"
        onClick={handleAddToCart}
        disabled={isUnavailable}
        aria-label={`Add ${product.name} to cart`}
        className="group block h-full w-full min-w-0 rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-white p-2 transition-[border-color,box-shadow] duration-500 ease-out group-hover:border-primary/40 group-hover:shadow-[0_6px_24px_rgba(0,0,0,0.06)] sm:p-2.5">
          {/* Product Image */}
          <span className="relative block aspect-square overflow-hidden rounded-xl bg-surface">
            {product.image ? (
              <Image
                src={product.image}
                alt={product.name}
                fill
                sizes="(max-width: 640px) 190px, (max-width: 1024px) 230px, 285px"
                className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
              />
            ) : (
              <span className="flex size-full items-center justify-center">
                <FlaskConical
                  size={48}
                  strokeWidth={1.2}
                  className="text-primary/40"
                  aria-hidden="true"
                />
              </span>
            )}

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-black/5 ring-inset"
            />
          </span>

          {/* Product Information */}
          <span className="flex flex-1 flex-col px-1.5 pt-3 pb-1.5 sm:px-2.5 sm:pt-4 sm:pb-2">
            {/* Category */}
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full bg-primary"
              />

              <span className="font-sans text-xs font-medium text-muted sm:text-sm">
                {product.category || "Research Peptides"}
              </span>
            </span>

            {/* Product Name */}
            <span className="mt-1.5 line-clamp-2 font-heading text-base font-semibold leading-snug text-secondary transition-colors duration-300 group-hover:text-primary-dark md:text-lg">
              {product.name}
            </span>

            {/* Price */}
            <span className="mt-auto flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 pt-1.5">
              {formatPrice(price) ? (
                <>
                  <span className="font-sans text-lg font-semibold tracking-tight text-secondary tabular-nums sm:text-xl">
                    {formatPrice(price)}
                  </span>

                  {hasDiscount && (
                    <span className="font-sans text-xs font-medium text-muted line-through tabular-nums sm:text-sm">
                      {formatPrice(compareAt)}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-sm font-medium text-muted">
                  View pricing
                </span>
              )}
            </span>
          </span>
        </span>
      </button>
    </article>
  );
}

export default function BestSeller({
  currentProduct = null,
  title = "Related",
  highlight = "Compounds.",
  description,
}: {
  currentProduct?: Product | null;
  title?: string;
  highlight?: string;
  description?: string;
}) {
  const products = useCatalog();
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => setReducedMotion(query.matches);

    update();

    query.addEventListener("change", update);

    return () => query.removeEventListener("change", update);
  }, []);

  const currentSlug = currentProduct?.slug;
  const currentCategory = currentProduct?.category;

  /* Filter and Sort Products */
  const sortedProducts = useMemo(() => {
    const displayProducts = products.filter(
      (product) =>
        product.active !== false &&
        product.slug !== currentSlug &&
        product.slug !== "cjc-1295-no-dac-ipamorelin"
    );

    if (!currentCategory) return displayProducts;

    return [...displayProducts].sort((a, b) => {
      const aMatch = a.category === currentCategory ? 1 : 0;
      const bMatch = b.category === currentCategory ? 1 : 0;

      return bMatch - aMatch;
    });
  }, [products, currentSlug, currentCategory]);

  if (!sortedProducts.length) return null;

  const canAnimate = sortedProducts.length >= 6 && !reducedMotion;

  return (
    <section
      id="bestsellers"
      aria-labelledby="bestsellers-title"
      className="relative isolate overflow-hidden px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header className="mx-auto mb-6 max-w-4xl text-center">
          <h2
            id="bestsellers-title"
            data-aos="fade-up"
            className="section-heading"
          >
            {title} <span className="text-primary">{highlight}</span>
          </h2>
        </header>

        {/* Product Marquee */}
        <div
          data-aos="fade-up"
          data-aos-delay="200"
          className="relative min-w-0 overflow-hidden"
        >
          {canAnimate ? (
            <div className="mask-[linear-gradient(to_right,transparent,black_5%,black_95%,transparent)] sm:mask-[linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
              <Marquee
                direction="left"
                speed={40}
                autoFill
                pauseOnHover
                pauseOnClick
                gradient={false}
                className="bestseller-marquee py-3"
              >
                {sortedProducts.map((product) => (
                  <ShowcaseCard
                    key={product.id ?? product.slug}
                    product={product}
                  />
                ))}
              </Marquee>
            </div>
          ) : (
            <div className="flex items-stretch overflow-x-auto py-3">
              {sortedProducts.map((product) => (
                <ShowcaseCard
                  key={product.id ?? product.slug}
                  product={product}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        .bestseller-marquee .rfm-marquee,
        .bestseller-marquee .rfm-initial-child-container {
          align-items: stretch;
        }

        .bestseller-marquee .rfm-child {
          display: flex;
        }

        .bestseller-marquee:focus-within .rfm-marquee {
          animation-play-state: paused !important;
        }
      `}</style>
    </section>
  );
}
