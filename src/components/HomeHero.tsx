"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import Image from "next/image";

type HeroFeature = {
  title: string;
  description: string;
  icon: string;
};

type HomeHeroProps = {
  heroFeatures: HeroFeature[];
  children: ReactNode;
};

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
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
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

        {/* Extended Bonds */}
        <path d="M215 76V18M315 76V18M115 192V242" />
        <path d="M65 105 25 82M365 105 405 82M365 163 405 186" />

        {/* Double Bonds */}
        <path d="M78 109 115 88M153 112V156M78 159 115 181" />
        <path d="M278 109 315 88M353 112V156M278 159 315 181" />
      </g>

      {/* Molecular Nodes */}
      {atoms.map(([x, y], index) => (
        <g key={index}>
          <circle
            cx={x}
            cy={y}
            r={index % 3 === 0 ? 7 : 5}
            fill="white"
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

      {/* Terminal Atoms */}
      <g fill="currentColor">
        <circle cx="25" cy="82" r="3.5" />
        <circle cx="405" cy="82" r="3.5" />
        <circle cx="405" cy="186" r="3.5" />
      </g>

      {/* Atomic Halos */}
      <g fill="none" stroke="currentColor" strokeWidth="1" opacity="0.35">
        <circle cx="115" cy="76" r="14" />
        <circle cx="265" cy="105" r="14" />
        <circle cx="315" cy="192" r="12" />
      </g>
    </svg>
  );
}

export default function HomeHero({ heroFeatures, children }: HomeHeroProps) {
  /* Scroll animations are set up site-wide in components/ScrollAnimations. */

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate w-full overflow-hidden bg-white"
    >
      {/* Main Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-30"
        style={{
          background: `
          radial-gradient(
            ellipse at 80% 10%,
            color-mix(in srgb, var(--color-primary) 22%, white),
            transparent 55%
          ),
          linear-gradient(
            115deg,
            white 15%,
            var(--color-accent-light) 60%,
            var(--color-accent) 100%
          )
        `,
        }}
      />

      {/* Refracted Glass Background */}
      <div
        aria-hidden="true"
        className="hero-refracted-glass pointer-events-none absolute inset-y-0 right-0 -z-20 w-full lg:w-[55%]"
      />

      {/* Soft Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_left,white,transparent_65%)]"
      />

      {/* Molecular Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        {/* Top Left */}
        <Molecule className="-top-5 -left-8 w-[280px] rotate-12 text-primary opacity-20 sm:w-[380px] lg:w-[480px] lg:opacity-30" />

        {/* Bottom Right */}
        <Molecule className="-right-8 -bottom-5 w-[300px] rotate-[190deg] text-primary opacity-25 sm:w-[420px] lg:w-[520px] lg:opacity-40" />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[5%] right-[1%] -z-10 hidden w-[32%] select-none opacity-[0.18] lg:block"
      >
        <Image
          src="/assets-t/t2.png"
          alt=""
          width={800}
          height={300}
          className="h-auto w-full object-contain"
        />
      </div>

      {/* Viewport Controlled Hero */}
      <div className="hero-viewport relative mx-auto grid w-full max-w-7xl grid-cols-1 px-4 sm:px-6 lg:px-0">
        {/* Main Showcase */}
        <div className="grid min-h-0 grid-cols-1 items-center lg:grid-cols-[0.88fr_1.12fr]">
          {/* Editorial Content */}
          <div className="hero-content relative z-10 flex min-w-0 flex-col items-center py-8 text-center lg:items-start lg:py-3 lg:text-left">
            {/* Premium 8X Testing Badge */}
            <div data-aos="fade-up">
              <Link
                href="/coa"
                className="hero-testing-badge group relative isolate inline-flex items-center gap-3 overflow-hidden rounded-2xl border border-primary/20 bg-linear-to-br from-white via-accent-light to-primary/10 p-1.5 pr-4 shadow-[0_3px_12px_rgba(0,0,0,0.035)] transition-colors duration-500 hover:border-primary/40 sm:gap-4 sm:p-2 sm:pr-5"
              >
                {/* 8X Highlight */}
                <span className="flex h-14 min-w-[74px] shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary/15 to-primary/5 px-2.5 sm:h-16 sm:min-w-[84px] sm:px-3">
                  <span className="inline-block bg-linear-to-br from-primary to-primary-dark bg-clip-text py-1 font-heading text-[42px] font-extrabold leading-[1.2] tracking-[-0.04em] text-transparent sm:text-[48px]">
                    8X
                  </span>
                </span>

                {/* Testing Details */}
                <span className="text-left">
                  <span className="block font-heading text-base font-semibold leading-snug text-secondary sm:text-lg">
                    Quality Testing
                  </span>

                  <span className="mt-1 flex items-center gap-1.5 font-sans text-sm text-muted">
                    For every batch
                  </span>
                </span>
              </Link>
            </div>

            {/* Main Heading */}
            <h1
              id="hero-heading"
              data-aos="fade-up"
              data-aos-delay="100"
              className="hero-main-heading mt-4 font-heading text-[clamp(2.25rem,4.5vw,4rem)] sm:text-[clamp(2.5rem,4.5vw,4rem)] font-bold leading-[1.08] tracking-[-0.035em] text-secondary"
            >
              Better Science.{" "}
              <span className="bg-linear-to-r block from-primary-dark to-primary bg-clip-text text-transparent">
                No Compromise.
              </span>
            </h1>

            {/* Description */}
            <p
              data-aos="fade-up"
              data-aos-delay="200"
              className="mt-4 max-w-[460px] font-sans text-md leading-relaxed text-muted md:text-xl"
            >
              Discover research compounds backed by a commitment to quality,
              analytical transparency, and scientific precision.
            </p>

            {/* CTA Buttons */}
            <div
              data-aos="fade-up"
              data-aos-delay="300"
              className="hero-actions mt-5 flex flex-wrap items-center justify-center gap-3 max-sm:flex-nowrap max-sm:gap-2.5 lg:justify-start"
            >
              <Link
                href="/shop"
                className="btn-primary max-sm:h-10! max-sm:gap-1.5! max-sm:px-4! max-sm:py-0! max-sm:text-sm!"
              >
                Explore Peptides
                <ArrowUpRight
                  size={19}
                  strokeWidth={1.7}
                  aria-hidden="true"
                  className="shrink-0 max-sm:size-4"
                />
              </Link>

              <Link
                href="/coa"
                className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-secondary/15 bg-white/80 px-5 font-sans text-sm font-semibold whitespace-nowrap text-secondary transition-colors duration-300 hover:border-secondary hover:bg-secondary hover:text-white max-sm:h-10 max-sm:gap-1.5 max-sm:px-4 max-sm:py-0 sm:h-13 sm:px-6 sm:text-base"
              >
                View Certificates
                <ArrowUpRight
                  size={17}
                  strokeWidth={1.7}
                  aria-hidden="true"
                  className="shrink-0 transition-transform duration-300 max-sm:size-4 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </div>

          {/* Interactive Product Showroom */}
          <div className="hero-product-showroom relative mx-auto flex min-h-0 w-full min-w-0 max-w-[480px] items-center justify-center sm:max-w-[560px] lg:h-full lg:max-w-none">
            {/* Product Lighting */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.65),transparent_70%)]"
            />

            {/* Existing Hanging Vials */}
            <div className="hero-product-stage relative">{children}</div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        /* ==========================================
         VIEWPORT LAYOUT
      ========================================== */

        .hero-viewport {
          grid-template-rows: auto;
        }

        .hero-product-stage {
          width: 100%;
        }

        @media (min-width: 1024px) {
          .hero-viewport {
            height: calc(100svh - var(--header-offset, 128px));
            grid-template-rows: minmax(0, 1fr) auto;
          }

          .hero-product-showroom {
            container-type: size;
          }

          .hero-product-stage {
            width: min(100%, calc(100cqh * 640 / 580));
          }
        }

        /* ==========================================
         SHORT DESKTOP SCREENS
      ========================================== */

        @media (min-width: 1024px) and (max-height: 850px) {
          .hero-main-heading {
            font-size: clamp(2.75rem, 4.2vw, 3.75rem);
          }

          .hero-description {
            margin-top: 12px;
            font-size: 16px;
          }

          .hero-actions {
            margin-top: 16px;
          }

          .hero-signature {
            margin-top: 16px;
          }
        }

        /* Prevent clipping on unusually short screens */

        @media (min-width: 1024px) and (max-height: 650px) {
          .hero-viewport {
            height: auto;
            min-height: calc(100svh - var(--header-offset, 128px));
          }

          .hero-product-showroom {
            container-type: normal;
          }

          .hero-product-stage {
            width: 100%;
          }
        }

        /* ==========================================
         PREMIUM TESTING BADGE SHINE
      ========================================== */

        .hero-testing-badge::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;

          background: linear-gradient(
            110deg,
            transparent 25%,
            rgba(255, 255, 255, 0.65) 48%,
            transparent 70%
          );

          transform: translateX(-130%);
          animation: hero-badge-shine 6s ease-in-out infinite;
        }

        @keyframes hero-badge-shine {
          0%,
          55% {
            transform: translateX(-130%);
          }

          85%,
          100% {
            transform: translateX(130%);
          }
        }

        /* ==========================================
         REFRACTED GLASS
      ========================================== */

        .hero-refracted-glass {
          background: repeating-linear-gradient(
            90deg,
            color-mix(in srgb, var(--color-primary) 12%, transparent) 0px,
            rgba(255, 255, 255, 0.08) 5px,
            rgba(255, 255, 255, 0.35) 18px,
            rgba(255, 255, 255, 0.55) 30px,
            rgba(255, 255, 255, 0.15) 39px,
            color-mix(in srgb, var(--color-primary) 10%, transparent) 42px
          );

          mask-image: linear-gradient(to right, transparent, black 35%, black);
        }

        @media (max-width: 1023px) {
          .hero-refracted-glass {
            opacity: 0.55;

            mask-image: linear-gradient(to bottom, transparent 10%, black 75%);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-testing-badge::after {
            animation: none;
          }
        }
      `}</style>
    </section>
  );
}
