"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  X,
  ArrowUpRight,
  FileCheck2,
  FileSearch,
  FlaskConical,
} from "lucide-react";

import type { Product, ProductVariant } from "@/data/products";
import { createCoaRecords } from "@/data/coa-records";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { CoaRecord } from "@/data/coa-records";
import CustomSelect from "../CustomSelect";
import PageHero from "../PageHero";

const columns = [
  "Research Product",
  "Batch Number",
  "Purity",
  "Test Date",
  "Laboratory",
  "Documents",
];

// PRODUCT CATALOG

interface CatalogItem {
  key: string;
  product: Product;
  variant: ProductVariant | null;
  record: CoaRecord;
}

const SAMPLE_PDF = "/assets-t/certificate.pdf";

function buildCatalog(products: Product[]): CatalogItem[] {
  const coaRecords = createCoaRecords(products);
  return products
  .filter((product) => product.active !== false)
  .flatMap((product, productIndex) =>
    (product.variants?.length ? product.variants : [null]).map(
      (variant, variantIndex): CatalogItem => {
        const actual = coaRecords[`${product.slug}:${variant?.id}`];

        const batchNumber = String(productIndex + 1).padStart(3, "0");

        const variantNumber = String(variantIndex + 1).padStart(2, "0");

        const demoRecord: CoaRecord = {
          lot: `SAMPLE-${batchNumber}-${variantNumber}`,
          accession: `SAMPLE-COA-${batchNumber}-${variantNumber}`,
          purity: "99.2% (sample)",
          testDate: "Sample record",
          laboratory: "Sample laboratory",
          pdfUrl: SAMPLE_PDF,
          demo: true,
        };

        return {
          key: `${product.slug}-${variant?.id ?? variantIndex}`,
          product,
          variant,
          record:
            actual && !actual.demo
              ? actual
              : { ...(actual ?? demoRecord), pdfUrl: SAMPLE_PDF, demo: true },
        };
      }
    )
  );
}

function buildCategories(catalog: CatalogItem[]): string[] {
  return [
  ...new Set(
    catalog
      .map(({ product }) => product.category)
      .filter((category): category is string => Boolean(category))
  ),
];
}

/* =====================================
   CERTIFICATE ROW
===================================== */

function CertificateRow({ item }: { item: CatalogItem }) {
  const { product, variant, record } = item;

  const purity =
    record.purity ??
    record.results?.find((result) =>
      result.name.toLowerCase().includes("purity")
    )?.value;

  const laboratory =
    record.laboratory ||
    record.lab ||
    record.results?.find((result) =>
      result.name.toLowerCase().includes("laboratory")
    )?.value;

  const purityValue = String(purity ?? "").trim();

  const formattedPurity = /^\d+(\.\d+)?$/.test(purityValue)
    ? `${purityValue}%`
    : purityValue || null;

  const details = [
    ["Batch Number", record?.lot],
    ["Purity", formattedPurity],
    ["Test Date", record?.testDate],
    ["Laboratory", laboratory],
  ];

  return (
    <article className="group relative grid min-w-0 gap-4 rounded-[22px] border border-secondary/10 bg-white p-4 shadow-[0_4px_15px_rgba(8,13,16,0.035)] transition-all duration-300 hover:border-primary/40 hover:shadow-[0_8px_25px_rgba(45,183,176,0.1)] xl:grid-cols-[2fr_1fr_0.7fr_1fr_1.1fr_1.6fr] xl:items-center xl:rounded-2xl xl:px-5">
      {/* Research Product */}

      <div className="flex min-w-0 items-center gap-3.5">
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="relative size-[72px] shrink-0 overflow-hidden rounded-xl border border-primary/10 bg-accent-light"
        >
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              fill
              sizes="72px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="flex size-full items-center justify-center">
              <FlaskConical
                size={28}
                strokeWidth={1.5}
                className="text-primary/50"
                aria-hidden="true"
              />
            </span>
          )}
        </Link>

        <div className="min-w-0">
          <Link href={`/products/${product.slug}`}>
            <h3 className="font-heading text-base leading-snug font-semibold tracking-tight text-secondary transition-colors duration-300 hover:text-primary-dark">
              {product.name}
            </h3>
          </Link>

          {variant?.label && (
            <span className="mt-2 inline-flex h-[26px] items-center rounded-full bg-secondary px-2.5 text-xs font-semibold text-white">
              {variant.label}
            </span>
          )}
        </div>
      </div>

      {/* Certificate Details */}

      <dl className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-xl border border-secondary/5 bg-surface p-3.5 xl:contents">
        {details.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="mb-1.5 text-[11px] font-medium text-muted xl:sr-only">
              {label}
            </dt>

            <dd
              className={`text-[13px] leading-relaxed font-semibold wrap-break-word ${
                value
                  ? label === "Purity"
                    ? "text-primary-dark"
                    : "text-secondary"
                  : "font-normal text-muted"
              }`}
            >
              {value || "Not provided"}
            </dd>
          </div>
        ))}
      </dl>

      {/* Document Actions */}

      <div className="flex min-w-0 items-center gap-2">
        <Link
          href={`/products/${product.slug}`}
          className="group/link inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-secondary/15 bg-white px-3 text-sm font-semibold whitespace-nowrap text-secondary transition-all duration-300 hover:border-secondary hover:bg-secondary hover:text-white"
        >
          Product
          <ArrowUpRight
            size={15}
            aria-hidden="true"
            className="transition-transform duration-300 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
          />
        </Link>

        {record?.pdfUrl ? (
          <a
            href={record.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${record.demo ? "COA" : "COA"} for ${product.name} ${variant?.label ?? ""}`}
            className="btn-primary h-10 flex-1 gap-1.5 px-3 text-sm sm:h-10 sm:px-3"
          >
            {record.demo ? "COA" : "COA"}
            <FileCheck2 size={16} aria-hidden="true" />
          </a>
        ) : (
          <span className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-secondary/10 bg-surface px-3 text-sm font-medium whitespace-nowrap text-muted">
            No PDF
          </span>
        )}
      </div>
    </article>
  );
}

/* =====================================
   MAIN COA LIBRARY
===================================== */

export default function CoALibrary({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const products = useCatalog();
  const catalog = useMemo(() => buildCatalog(products), [products]);
  const categories = useMemo(() => buildCategories(catalog), [catalog]);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("all");

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();

    return catalog.filter(({ product, variant, record }) => {
      const matchesCategory =
        category === "all" || product.category === category;

      const matchesQuery = [
        product.name,
        product.category,
        variant?.label,
        record?.lot,
        record?.accession,
        record?.laboratory,
        record?.lab,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search);

      return matchesCategory && matchesQuery;
    });
  }, [catalog, query, category]);

  const productCount = new Set(filtered.map(({ product }) => product.slug))
    .size;

  const documentCount = filtered.filter(({ record }) =>
    Boolean(record?.pdfUrl)
  ).length;

  const clearFilters = () => {
    setQuery("");
    setCategory("all");
  };

  return (
    <main className="min-h-screen bg-white">
      <PageHero
        breadcrumb="COA"
        title="Lab"
        highlight="Reports."
        description="Explore batch-specific certificates and analytical results."
      />

      <section
        aria-labelledby="coa-library-heading"
        className="relative isolate bg-primary/2 px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          {/* Search & Filter Panel */}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Search Input */}
            <div className="relative w-full min-w-0 sm:flex-1 lg:max-w-[390px]">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-primary/60 sm:left-4"
              />

              <label htmlFor="coa-search" className="sr-only">
                Search products or batch numbers
              </label>

              <input
                id="coa-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search product or batch number..."
                className="h-11 w-full min-w-0 rounded-2xl border border-[#DCE8ED] bg-white pr-10 pl-10 text-[12px] text-secondary transition-colors outline-none placeholder:text-[#91A3AB] focus:border-primary sm:h-12 sm:pl-11 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
              />

              {/* Clear Search */}
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-primary transition-colors hover:bg-accent"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Category Filter */}
            <CustomSelect
              id="coa-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="All Categories"
              className="w-full text-[12px] sm:w-[240px] sm:text-sm"
              options={[
                { value: "all", label: "All Categories" },
                ...categories.map((name) => ({
                  value: name,
                  label: name,
                })),
              ]}
            />
          </div>

          {/* Results Information */}

          <div className="mt-7 mb-4 flex flex-wrap items-center justify-between gap-3">
            {(query || category !== "all") && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-full border border-secondary/10 bg-white px-3 py-1.5 text-xs font-semibold text-secondary transition-colors hover:bg-secondary hover:text-white"
              >
                <X size={13} />
                Clear Filters
              </button>
            )}
          </div>

          {/* Desktop Table Header */}

          <div className="relative isolate mb-3 hidden overflow-hidden rounded-2xl bg-secondary px-5 py-5 shadow-[0_6px_20px_rgba(8,13,16,0.12)] xl:grid xl:grid-cols-[2fr_1fr_0.7fr_1fr_1.1fr_1.6fr] xl:gap-4">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-r from-primary/10 via-transparent to-primary/5"
            />

            {columns.map((column) => (
              <span key={column} className="text-sm font-semibold text-white">
                {column}
              </span>
            ))}
          </div>

          {/* All Product Records */}

          {filtered.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-1 xl:gap-3">
              {filtered.map((item) => (
                <CertificateRow key={item.key} item={item} />
              ))}
            </div>
          ) : (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[28px] border border-secondary/10 bg-white px-5 py-10 text-center shadow-[0_8px_30px_rgba(8,13,16,0.04)]">
              <span className="flex size-20 items-center justify-center rounded-full border border-primary/10 bg-accent-light">
                <FileSearch
                  size={36}
                  strokeWidth={1.5}
                  className="text-primary-dark"
                  aria-hidden="true"
                />
              </span>

              <h3 className="font-heading mt-5 text-xl font-semibold tracking-tight text-secondary">
                No Matching Records
              </h3>

              <p className="mt-2 text-[15px] text-muted">
                Try a different product or batch number.
              </p>

              <button
                type="button"
                onClick={clearFilters}
                className="btn-primary mt-6 h-11 px-6 sm:h-11 sm:px-6"
              >
                Clear Filters
              </button>
            </div>
          )}

          {/* Documentation Notice */}

          <aside
            aria-label="Certificate information"
            className="relative mt-9 flex items-start gap-3 overflow-hidden rounded-2xl border border-white/10 bg-secondary p-5 shadow-[0_8px_25px_rgba(8,13,16,0.08)] sm:items-center sm:gap-4"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary-light">
              <FileCheck2 size={23} aria-hidden="true" />
            </span>

            <div>
              <h3 className="font-heading text-sm font-semibold text-white">
                Research Documentation
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-white/70 sm:text-[13px]">
                Certificates of Analysis are specific to their corresponding
                products and batches. All compounds are intended for research
                use only.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
