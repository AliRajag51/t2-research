"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Marquee from "react-fast-marquee";
import { ArrowUpRight, Check, FileCheck2, QrCode } from "lucide-react";

import { useCatalog } from "@/components/catalog/CatalogProvider";

type Report = {
  id: string;
  name: string;
  strength: string;
};

const chromatograms = [
  "M0 65 C12 58 18 72 30 65 S48 58 58 65 S75 72 85 64 S100 58 110 65 L135 65 C150 65 151 12 163 12 S176 65 190 65 L240 65",

  "M0 65 C15 65 19 58 28 65 S45 70 55 65 L85 65 C96 65 100 46 110 46 S125 65 136 65 C149 65 150 8 162 8 S177 65 192 65 L240 65",

  "M0 65 C12 62 18 70 30 65 L60 65 C70 65 74 52 82 52 S93 65 104 65 L143 65 C154 65 156 17 166 17 S180 65 193 65 L240 65",

  "M0 65 C15 59 22 70 35 65 S55 60 65 65 L100 65 C111 65 113 53 121 53 S132 65 142 65 C155 65 157 10 169 10 S183 65 198 65 L240 65",
];

/* The five tests every batch goes through (same list as the 5X Testing section). */
const batchTests = [
  "Identity",
  "Purity",
  "Net Content",
  "Endotoxins",
  "Sterility",
];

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

function Chromatogram({ index }: { index: number }) {
  const path = chromatograms[index % chromatograms.length];

  return (
    <figure className="relative isolate overflow-hidden rounded-xl border border-primary/10 bg-linear-to-br from-white to-accent-light/80 px-2 pt-3 pb-2">
      <svg
        viewBox="0 0 240 82"
        role="img"
        aria-label="Illustrative chromatogram, not measured laboratory data"
        className="h-[76px] w-full overflow-visible sm:h-[85px]"
      >
        {/* Laboratory Chart Grid */}
        {[12, 30, 48, 66].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="240"
            y2={y}
            stroke="var(--color-primary-dark)"
            strokeOpacity="0.12"
            strokeWidth="0.8"
            strokeDasharray="4 4"
          />
        ))}

        {/* Chart Area */}
        <path
          d={`${path} L240 80 L0 80 Z`}
          fill="var(--color-primary)"
          fillOpacity="0.12"
        />

        {/* Chromatogram Line */}
        <path
          d={path}
          fill="none"
          stroke="var(--color-primary-dark)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Fine Highlight */}
        <path
          d={path}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="0.7"
          strokeLinecap="round"
        />
      </svg>
    </figure>
  );
}

function ReportCard({ report, index }: { report: Report; index: number }) {
  return (
    <article className="group relative isolate mx-2 flex h-full w-[250px] shrink-0 flex-col overflow-hidden rounded-2xl border border-primary/15 bg-linear-to-br from-white via-white to-accent-light/80 p-4 shadow-[0_3px_12px_rgba(0,127,156,0.04)] transition-colors duration-500 hover:border-primary/40 sm:mx-2.5 sm:w-[290px] sm:p-5">
      {/* Report Header */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            title={report.name}
            className="truncate font-heading text-xl font-bold leading-tight tracking-tight text-secondary"
          >
            {report.name}
          </h3>
          <p className="mt-1 font-sans text-xs font-semibold tracking-wide text-primary-dark">
            {report.strength}
          </p>
        </div>

        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-accent-light text-primary-dark transition-colors duration-300 group-hover:bg-primary/15">
          <FileCheck2 size={20} strokeWidth={1.6} aria-hidden="true" />
        </span>
      </div>

      {/* Analytical Chart */}
      <Chromatogram index={index} />

      {/* Report Details */}
      <dl className="mt-3 divide-y divide-border font-sans text-xs sm:text-sm">
        <div className="flex items-center justify-between gap-2 py-2">
          <dt className="text-muted">Report Type</dt>
          <dd className="font-semibold text-secondary">COA</dd>
        </div>
        <div className="flex items-center justify-between gap-2 py-2">
          <dt className="text-muted">Batch Testing</dt>
          <dd className="inline-flex items-center rounded-full bg-primary/12 px-2.5 py-0.5 font-heading text-xs font-bold text-primary-dark">
            5X Tested
          </dd>
        </div>
      </dl>

      {/* Five tests per batch */}
      <ul
        aria-label="Tests performed on every batch"
        className="mb-3 flex flex-wrap gap-1.5"
      >
        {batchTests.map((test) => (
          <li
            key={test}
            className="inline-flex items-center gap-1 rounded-full border border-primary/15 bg-white px-2 py-0.5 font-sans text-[11px] font-medium text-secondary"
          >
            <Check
              size={11}
              strokeWidth={3}
              className="text-primary-dark"
              aria-hidden="true"
            />
            {test}
          </li>
        ))}
      </ul>

      {/* Card Footer */}
      <footer className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="font-sans text-xs font-medium text-muted">
          Laboratory Documentation
        </span>

        <QrCode
          size={21}
          strokeWidth={1.7}
          className="text-primary-dark"
          aria-hidden="true"
        />
      </footer>
    </article>
  );
}

export default function LaboratoryTransparency() {
  const products = useCatalog();
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => setReducedMotion(query.matches);

    update();

    query.addEventListener("change", update);

    return () => query.removeEventListener("change", update);
  }, []);

  /* Generate Reports From Product Catalog */
  const reports: Report[] = products
    .filter((product) => product.active !== false)
    .flatMap((product) =>
      product.variants.map((variant, index) => ({
        id: `${product.slug}-${index}`,
        name: product.name,
        strength: (variant.strength ?? variant.label).replace(
          /(\d)\s*mg\b/gi,
          "$1 MG"
        ),
      }))
    );

  /* Divide Reports Into Two Rows */
  const firstRow = reports.filter((_, index) => index % 2 === 0);
  const secondRow = reports.filter((_, index) => index % 2 !== 0);

  return (
    <section
      aria-labelledby="laboratory-heading"
      className="relative isolate overflow-hidden bg-linear-to-br from-primary-dark via-primary to-primary-dark px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      {/* Premium Gradient Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: `
            radial-gradient(
              ellipse at 10% 0%,
              rgba(255,255,255,0.15),
              transparent 50%
            ),
            radial-gradient(
              ellipse at 90% 100%,
              rgba(0,0,0,0.15),
              transparent 55%
            )
          `,
        }}
      />
      <Molecule className="absolute top-[-10px] left-[-35px] w-[250px] rotate-12 text-primary opacity-20 sm:w-[340px] lg:top-[-15px] lg:left-[-40px] lg:w-[430px] lg:opacity-30" />

      <Molecule className="absolute right-[-25px] bottom-[-25px] w-[270px] rotate-[190deg] text-primary opacity-20 sm:right-[-35px] sm:bottom-[-35px] sm:w-[370px] lg:right-[-35px] lg:bottom-[-40px] lg:w-[460px] lg:opacity-30" />

      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header
          data-aos="fade-up"
          className="mx-auto mb-8 max-w-3xl text-center sm:mb-10"
        >
          <h2 id="laboratory-heading" className="section-heading text-white!">
            Science Behind <span className="text-white/90">Every Vial.</span>
          </h2>

          <p className="mx-auto mt-3 max-w-xl font-sans text-md leading-relaxed text-white/90 md:text-xl">
            Explore our compounds and their laboratory documentation.
          </p>
        </header>

        {/* Double Report Marquee */}
        <div
          data-aos="fade-up"
          data-aos-delay="100"
          className="relative min-w-0 overflow-hidden"
        >
          <div
            className={`space-y-4 sm:space-y-5 ${
              reducedMotion
                ? ""
                : "mask-[linear-gradient(to_right,transparent,black_5%,black_95%,transparent)] sm:mask-[linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
            }`}
          >
            {[
              {
                items: firstRow,
                direction: "left" as const,
                speed: 28,
              },
              {
                items: secondRow,
                direction: "right" as const,
                speed: 25,
              },
            ].map((row) =>
              row.items.length > 0 ? (
                reducedMotion ? (
                  <div
                    key={row.direction}
                    className="flex overflow-x-auto py-1"
                  >
                    {row.items.map((report, index) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        index={index}
                      />
                    ))}
                  </div>
                ) : (
                  <Marquee
                    key={row.direction}
                    direction={row.direction}
                    speed={row.speed}
                    pauseOnHover
                    autoFill
                    gradient={false}
                    className="py-1"
                  >
                    {row.items.map((report, index) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        index={index}
                      />
                    ))}
                  </Marquee>
                )
              ) : null
            )}
          </div>
        </div>

        {/* Bottom CTA */}
        <div
          data-aos="fade-up"
          className="mt-8 flex flex-col items-center text-center"
        >
          <Link
            href="/coa"
            className="group inline-flex h-13 items-center justify-center gap-3 rounded-full border border-white bg-white px-7 font-sans text-sm font-semibold text-primary-dark transition-colors duration-300 hover:bg-accent-light"
          >
            Explore COA Library
            <ArrowUpRight
              size={19}
              strokeWidth={1.7}
              aria-hidden="true"
              className="transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
