"use client";

import { useState } from "react";
import { ArrowDown } from "lucide-react";

import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { Product } from "@/data/products";
import ProductCard from "./ProductCard";
import QuickView from "./QuickView";

const PRODUCTS_PER_PAGE = 8;

export default function ProductGrid() {
  const products = useCatalog();
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [visibleCount, setVisibleCount] = useState(PRODUCTS_PER_PAGE);

  const activeProducts = products.filter((product) => product.active !== false);

  const displayedProducts = activeProducts.slice(0, visibleCount);

  const hasMoreProducts = visibleCount < activeProducts.length;

  const progress = activeProducts.length
    ? (displayedProducts.length / activeProducts.length) * 100
    : 0;

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + PRODUCTS_PER_PAGE);
  };

  return (
    <section
      id="shop"
      aria-labelledby="collection-heading"
      className="px-4 sm:px-6 py-12 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header data-aos="fade-up" className="mb-8 text-center">
          <h2 id="collection-heading" className="section-heading">
            Featured <span className="text-primary">Compounds.</span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl font-sans md:text-xl text-md leading-7 text-muted">
            Premium peptides for scientific discovery.
          </p>
        </header>

        {/* Product Grid */}
        {displayedProducts.length > 0 ? (
          <>
            <div
              id="collection-products"
              className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"
            >
              {displayedProducts.map((product, index) => (
                <div
                  key={product.id}
                  data-aos="fade-up"
                  data-aos-delay={(index % 4) * 80}
                  className="h-full min-w-0"
                >
                  <ProductCard
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                </div>
              ))}
            </div>

            {/* Load More Products */}
            <div className="mt-4 flex flex-col items-center">
              {/* See More Button */}
              {hasMoreProducts && (
                <button
                  type="button"
                  onClick={handleLoadMore}
                  aria-controls="collection-products"
                  className="group mt-6 inline-flex items-center gap-5 rounded-full border border-dark/15 bg-white py-2 pr-2 pl-6 text-sm font-semibold text-dark transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:bg-primary/2"
                >
                  See More Products
                  <span className="flex size-9 items-center justify-center rounded-full bg-dark text-white transition-colors duration-300 group-hover:bg-primary">
                    <ArrowDown
                      size={18}
                      className="transition-transform duration-300 group-hover:translate-y-0.5"
                    />
                  </span>
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="bg-surface rounded-2xl px-6 py-16 text-center">
            <p className="text-muted font-sans text-sm">
              No products are available at the moment.
            </p>
          </div>
        )}
      </div>

      {/* Quick View Modal */}
      {quickViewProduct && (
        <QuickView
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
        />
      )}
    </section>
  );
}
