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

function Molecule({ className = "" }: { className?: string }) {
  const atoms = [
    [65, 105],
    [115, 76],
    [165, 105],
    [165, 163],
    [115, 192],
    [65, 163],
    [215, 76],
    [265, 105],
    [265, 163],
    [315, 192],
    [365, 163],
    [365, 105],
    [315, 76],
    [215, 18],
    [315, 18],
    [115, 242],
  ];

  return (
    <svg
      viewBox="0 0 440 280"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    >
      {/* Secondary Molecular Structure */}
      <g fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.25">
        <path d="M310 20 350 -3 390 20V66L350 89 310 66Z" />
        <path d="M390 66 430 89V135L390 158" />
        <path d="M15 205 55 182 95 205V251L55 274 15 251Z" />
      </g>

      {/* Main Molecular Bonds */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M65 105 115 76 165 105V163L115 192 65 163Z" />
        <path d="M165 105 215 76 265 105" />
        <path d="M265 105 315 76 365 105V163L315 192 265 163Z" />
        <path d="M215 76V18M315 76V18M115 192V242" />
        <path d="M65 105 25 82M365 105 405 82M365 163 405 186" />
        <path d="M78 109 115 88M153 112V156M78 159 115 181" />
        <path d="M278 109 315 88M353 112V156M278 159 315 181" />
      </g>

      {/* Molecular Atoms */}
      {atoms.map(([x, y], index) => (
        <g key={index}>
          <circle
            cx={x}
            cy={y}
            r={index % 3 === 0 ? 7 : 5}
            fill="white"
            fillOpacity="0.85"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx={x}
            cy={y}
            r={index % 3 === 0 ? 3 : 2}
            fill="currentColor"
          />
        </g>
      ))}

      {/* Atomic Halos */}
      <g fill="none" stroke="currentColor" strokeWidth="1" opacity="0.4">
        <circle cx="115" cy="76" r="14" />
        <circle cx="265" cy="105" r="14" />
        <circle cx="315" cy="192" r="12" />
      </g>
    </svg>
  );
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
      <Molecule className="absolute top-[-10px] left-[-35px] w-[250px] rotate-12 text-primary opacity-20 sm:w-[340px] lg:top-[-15px] lg:left-[-40px] lg:w-[430px] lg:opacity-30" />

      <Molecule className="absolute right-[-25px] bottom-[-25px] w-[270px] rotate-[190deg] text-primary opacity-20 sm:right-[-35px] sm:bottom-[-35px] sm:w-[370px] lg:right-[-35px] lg:bottom-[-40px] lg:w-[460px] lg:opacity-30" />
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
