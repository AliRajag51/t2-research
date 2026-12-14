"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Marquee from "react-fast-marquee";
import { FlaskConical, ShoppingBag } from "lucide-react";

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

  const productHref = `/products/${product.slug}`;

  const handleAddToCart = () => {
    if (isUnavailable || !variant) return;

    addItem(product, variant, 1);
    openCart();
  };

  return (
    <article className="mx-1.5 h-full w-[190px] shrink-0 sm:mx-2 sm:w-[230px] lg:mx-2.5 lg:w-[270px] xl:mx-3 xl:w-[285px]">
      <div className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-primary/15 bg-white text-left transition-colors duration-300 hover:border-primary/60">
        {/* Image, name and price open the product page */}
        <Link
          href={productHref}
          aria-label={`View ${product.name}`}
          className="flex min-w-0 flex-1 flex-col focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          {/* Catalog Header */}
          <span className="flex w-full items-center gap-2 border-b border-primary/10 px-3 py-2.5 sm:px-4">
            <FlaskConical
              size={14}
              strokeWidth={1.6}
              className="shrink-0 text-primary-dark"
            />

            <span className="truncate font-sans text-[10px] font-medium tracking-wide text-muted sm:text-xs">
              {product.category || "Research Peptides"}
            </span>
          </span>

          {/* Product Showcase */}
          <span className="relative block aspect-square w-full overflow-hidden bg-accent-light/40">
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
          </span>

          {/* Product Name */}
          <span className="flex w-full flex-1 items-center border-t border-primary/10 px-3 py-3 sm:px-4 sm:py-4">
            <span className="line-clamp-2 font-heading text-base font-semibold leading-snug tracking-tight text-secondary transition-colors group-hover:text-primary-dark sm:text-lg lg:text-xl">
              {product.name}
            </span>
          </span>
        </Link>

        {/* Integrated Purchase Section */}
        <div className="mt-auto flex w-full items-stretch border-t border-primary/15 bg-accent-light/50">
          <Link
            href={productHref}
            tabIndex={-1}
            aria-hidden="true"
            className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-3 sm:px-4 sm:py-4"
          >
            {formatPrice(price) ? (
              <>
                <span className="font-sans text-lg font-semibold leading-none tracking-tight text-secondary tabular-nums sm:text-xl">
                  {formatPrice(price)}
                </span>

                {hasDiscount && (
                  <span className="font-sans text-xs text-muted line-through tabular-nums">
                    {formatPrice(compareAt)}
                  </span>
                )}
              </>
            ) : (
              <span className="text-xs font-medium text-muted">
                View pricing
              </span>
            )}
          </Link>

          {/* Cart Action — the only part that adds to cart */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isUnavailable}
            aria-label={`Add ${product.name} to cart`}
            className="flex w-12 shrink-0 items-center justify-center border-l border-primary/15 bg-primary/10 text-primary-dark transition-colors duration-300 hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 sm:w-14"
          >
            <ShoppingBag size={20} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function CardSlider({
  currentProduct = null,
}: {
  currentProduct?: Product | null;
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

  /* Filter and Sort Products */
  const currentCategory = currentProduct?.category;

  const sortedProducts = useMemo(() => {
    const displayProducts = products.filter(
      (product) =>
        product.active !== false &&
        product.slug !== "cjc-1295-no-dac-ipamorelin"
    );

    if (!currentCategory) return displayProducts;

    return [...displayProducts].sort((a, b) => {
      const aMatch = a.category === currentCategory ? 1 : 0;
      const bMatch = b.category === currentCategory ? 1 : 0;

      return bMatch - aMatch;
    });
  }, [products, currentCategory]);

  if (!sortedProducts.length) return null;

  const canAnimate = sortedProducts.length >= 6 && !reducedMotion;

  return (
    <section
      id="research-favorites"
      aria-labelledby="research-favorites-title"
      className="relative isolate overflow-hidden bg-linear-to-br from-accent-light via-white to-primary/10 px-4 py-12 sm:px-6 md:py-14 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header className="mx-auto mb-6 max-w-4xl text-center">
          <h2
            id="research-favorites-title"
            data-aos="fade-up"
            className="section-heading"
          >
            Research <span className="text-primary">Favorites.</span>
          </h2>

          <p
            data-aos="fade-up"
            data-aos-delay="100"
            className="mx-auto mt-4 max-w-xl text-md leading-relaxed text-muted md:text-xl"
          >
            Explore a diverse collection of compounds for laboratory research.
          </p>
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
                className="product-showcase-marquee py-3"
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
            <div className="flex overflow-x-auto py-3">
              {sortedProducts.map((product) => (
                <ShowcaseCard
                  key={product.id ?? product.slug}
                  product={product}
                />
              ))}
            </div>
          )}
        </div>

        {/* Section CTA */}
        <div data-aos="fade-up" className="mt-8 flex justify-center">
          <Link href="/shop" className="btn-primary">
            Explore All Products
          </Link>
        </div>
      </div>

      <style jsx global>{`
        .product-showcase-marquee .rfm-marquee,
        .product-showcase-marquee .rfm-initial-child-container {
          align-items: stretch;
        }

        .product-showcase-marquee .rfm-child {
          display: flex;
        }

        .product-showcase-marquee:focus-within .rfm-marquee {
          animation-play-state: paused !important;
        }
      `}</style>
    </section>
  );
}
