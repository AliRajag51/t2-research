"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  X,
  PackageSearch,
  FlaskConical,
  TrendingUp,
} from "lucide-react";

import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { Product } from "@/data/products";

const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(price));

function ProductResult({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const variants = product.variants || [];
  const variant = variants[product.defaultVariant ?? 0] || variants[0];

  const inStock =
    variant?.inStock !== false &&
    (variant?.stock == null || Number(variant.stock) > 0);

  return (
    <Link
      href={`/products/${product.slug}`}
      onClick={onClose}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-surface transition-colors duration-300 hover:bg-accent"
    >
      {/* Product Preview */}
      <div className="relative aspect-[4/3] overflow-hidden">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 45vw, 220px"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <FlaskConical
              size={32}
              strokeWidth={1.5}
              className="text-primary-dark"
            />
          </div>
        )}

        <span className="absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full bg-white text-secondary transition-all duration-300 group-hover:-translate-y-1 group-hover:bg-secondary group-hover:text-white motion-reduce:transform-none">
          <ArrowUpRight size={18} strokeWidth={1.8} />
        </span>
      </div>

      {/* Product Details */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 font-heading text-base font-semibold leading-snug text-secondary">
          {product.name}
        </h3>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {variant?.label && (
            <span className="font-sans text-sm text-muted">
              {variant.label}
            </span>
          )}

          <span
            className={`flex items-center gap-1.5 text-sm ${
              inStock ? "text-emerald-700" : "text-red-600"
            }`}
          >
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${
                inStock ? "bg-emerald-500" : "bg-red-500"
              }`}
            />

            {inStock ? "In Stock" : "Out of Stock"}
          </span>
        </div>

        {variant?.price != null && (
          <span className="mt-auto font-sans text-base font-semibold text-secondary">
            {formatPrice(variant.price)}
          </span>
        )}
      </div>
    </Link>
  );
}

export default function HeaderSearch({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const products = useCatalog();
  const availableProducts = useMemo(
    () => products.filter((product) => product.active !== false),
    [products],
  );
  const [query, setQuery] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const searchResults = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!search) return [];

    return availableProducts
      .map((product) => {
        const name = product.name?.toLowerCase() || "";
        const slug = product.slug?.toLowerCase() || "";

        const searchableText = [
          product.name,
          product.slug,
          product.category,
          product.description,
          product.badge,
          ...(product.variants || []).map((variant) => variant.label),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchableText.includes(search)) return null;

        const score =
          name === search
            ? 100
            : name.startsWith(search)
              ? 80
              : name.includes(search)
                ? 60
                : slug.includes(search)
                  ? 40
                  : 20;

        return { ...product, searchScore: score };
      })
      .filter(
        (result): result is Product & { searchScore: number } => result !== null
      )
      .sort((a, b) => b.searchScore - a.searchScore);
  }, [query, availableProducts]);

  const suggestedProducts = useMemo(() => {
    const featured = availableProducts.filter((product) =>
      /featured|best.?sell|popular/i.test(product.badge || "")
    );

    return (featured.length ? featured : availableProducts).slice(0, 2);
  }, [availableProducts]);

  const closeSearch = useCallback(() => {
    setQuery("");
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const timeout = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 100);

    return () => clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest("[data-header-search-trigger]")) return;

      if (!panelRef.current?.contains(event.target)) {
        closeSearch();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSearch();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closeSearch]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!searchResults.length) return;

    router.push(`/products/${searchResults[0].slug}`);
    closeSearch();
  };

  const hasQuery = Boolean(query.trim());

  const displayedProducts = hasQuery
    ? searchResults.slice(0, 3)
    : suggestedProducts;

  return (
    <div
      ref={panelRef}
      id="header-search"
      role="region"
      aria-label="Product search"
      aria-hidden={!open}
      inert={!open}
      className={`absolute top-full left-1/2 z-[100] mt-2 w-[calc(100%_-_20px)] max-w-[960px] -translate-x-1/2 origin-top overflow-hidden rounded-2xl border border-border bg-white shadow-[0_20px_70px_rgba(0,0,0,0.12)] transition-[opacity,transform,visibility] duration-300 ease-out motion-reduce:transition-none ${
        open
          ? "visible translate-y-0 opacity-100"
          : "invisible -translate-y-3 opacity-0"
      }`}
    >
      <div className="grid max-h-[calc(100dvh-150px)] overflow-y-auto overscroll-contain md:grid-cols-[280px_minmax(0,1fr)]">
        {/* Left — Search Workspace */}
        <section className="relative isolate flex flex-col overflow-hidden bg-accent p-4 sm:p-5 md:p-6">
          {/* Architectural Background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 opacity-50 [background-image:linear-gradient(var(--color-primary)/10%,transparent)]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-20 -z-10 hidden size-64 rounded-full border-[40px] border-primary/10 md:block"
          />

          {/* Search Heading */}
          <header className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-heading text-xl font-semibold text-secondary">
              Explore Collection
            </h2>

            <button
              type="button"
              onClick={closeSearch}
              aria-label="Close search"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-secondary transition-colors hover:bg-secondary hover:text-white md:hidden"
            >
              <X size={19} />
            </button>
          </header>

          {/* Search Input */}
          <form onSubmit={handleSearch} role="search">
            <label htmlFor="product-search" className="sr-only">
              Search products
            </label>

            <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-white px-3 transition-all duration-300 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
              <Search
                size={20}
                strokeWidth={1.7}
                className="shrink-0 text-secondary"
              />

              <input
                ref={inputRef}
                id="product-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search products..."
                autoComplete="off"
                className="h-12 min-w-0 flex-1 bg-transparent font-sans text-base text-secondary outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
              />

              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-secondary"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!searchResults.length}
              className="mt-2 hidden h-11 w-full items-center justify-center gap-2 rounded-xl bg-secondary font-sans text-sm font-semibold text-white transition-colors hover:bg-primary hover:text-secondary disabled:cursor-not-allowed disabled:opacity-40 md:flex"
            >
              Search
              <ArrowRight size={17} />
            </button>
          </form>

          <p className="mt-4 hidden font-sans text-sm leading-relaxed text-secondary/70 md:block">
            Find research compounds by product name, category, or available
            strength.
          </p>

          {/* Collection Navigation */}
          <div className="mt-auto hidden pt-12 md:block">
            <div className="mb-3 h-px w-full bg-primary/20" />

            <Link
              href="/shop"
              onClick={closeSearch}
              className="group flex items-center justify-between gap-3 font-sans text-base font-semibold text-secondary"
            >
              All Products
              <span className="flex size-9 items-center justify-center rounded-full bg-white transition-colors group-hover:bg-primary">
                <ArrowUpRight size={18} />
              </span>
            </Link>
          </div>
        </section>

        {/* Right — Product Discovery */}
        <section className="min-w-0 p-3 sm:p-5 md:p-6">
          <header className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary-dark">
                {hasQuery ? (
                  <PackageSearch size={20} strokeWidth={1.7} />
                ) : (
                  <TrendingUp size={20} strokeWidth={1.7} />
                )}
              </span>

              <h3 className="font-heading text-base font-semibold text-secondary">
                {hasQuery ? "Search Results" : "Discover Products"}
              </h3>
            </div>

            <div className="flex items-center gap-3">
              {hasQuery && (
                <span
                  aria-live="polite"
                  className="whitespace-nowrap font-sans text-sm text-muted"
                >
                  {searchResults.length} results
                </span>
              )}

              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-surface text-secondary transition-colors hover:bg-secondary hover:text-white md:flex"
              >
                <X size={19} />
              </button>
            </div>
          </header>

          {/* Product Grid */}
          {displayedProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
              {displayedProducts.map((product, index) => (
                <div
                  key={product.id}
                  className={open ? "search-product-reveal flex" : "flex"}
                  style={{
                    animationDelay: `${index * 50}ms`,
                  }}
                >
                  <div className="grid w-full min-w-0">
                    <ProductResult product={product} onClose={closeSearch} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Empty State */
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl bg-surface p-6 text-center">
              <PackageSearch
                size={40}
                strokeWidth={1.3}
                className="text-primary-dark"
              />

              <h3 className="mt-4 font-heading text-lg font-semibold text-secondary">
                No products found
              </h3>

              <p className="mt-2 font-sans text-sm text-muted">
                Try a different product name or strength.
              </p>

              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                className="mt-4 font-sans text-sm font-semibold text-primary-dark underline underline-offset-4"
              >
                Clear Search
              </button>
            </div>
          )}

          {/* Mobile Collection Link */}
          <Link
            href="/shop"
            onClick={closeSearch}
            className="mt-4 flex items-center justify-between rounded-xl bg-accent px-4 py-3 font-sans text-sm font-semibold text-secondary md:hidden"
          >
            View All Products
            <ArrowRight size={18} />
          </Link>
        </section>
      </div>

      <style jsx global>{`
        .search-product-reveal {
          animation: search-product-reveal 0.35s cubic-bezier(0.22, 1, 0.36, 1)
            both;
        }

        @keyframes search-product-reveal {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .search-product-reveal {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
