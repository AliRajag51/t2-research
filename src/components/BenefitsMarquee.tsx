"use client";

import Marquee from "react-fast-marquee";
import Script from "next/script";

const benefits = [
  { title: "≥99% Verified Purity", icon: "/icons/content.json" },
  { title: "8X Batch Testing", icon: "/icons/network.json" },
  { title: "Same-Day Dispatch", icon: "/icons/truck.json" },
  { title: "Independent US Lab Testing", icon: "/icons/verified.json" },
  { title: "Secure Packaging", icon: "/icons/package.json" },
  { title: "Nationwide Shipping", icon: "/icons/world.json" },
  { title: "24/7 Customer Support", icon: "/icons/support.json" },
];

export default function BenefitsMarquee() {
  return (
    <section
      aria-label="Customer benefits"
      className="relative isolate w-full overflow-hidden border-y border-primary-dark/40 bg-linear-to-br from-primary-dark via-[#0592b2] to-primary-dark py-2"
    >
      <Script
        src="https://cdn.lordicon.com/lordicon.js"
        strategy="lazyOnload"
      />

      {/* Premium Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_10%_0%,rgba(13,195,234,0.35),transparent_50%),radial-gradient(ellipse_at_90%_100%,rgba(0,90,115,0.35),transparent_55%)]"
      />

      {/* Soft Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.12),transparent_70%)]"
      />

      <Marquee
        speed={35}
        direction="left"
        pauseOnHover
        autoFill
        gradient={false}
        className="benefits-marquee"
      >
        {benefits.map((benefit) => (
          <div
            key={benefit.title}
            className="flex shrink-0 items-center gap-4 pr-4 sm:gap-5 sm:pr-5"
          >
            {/* Floating Glass Capsule */}
            <div className="group relative isolate flex shrink-0 items-center gap-2 overflow-hidden rounded-full border border-white bg-white py-1 pr-4 pl-2 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),0_2px_5px_rgba(0,0,0,0.035)] transition-colors duration-500 hover:border-primary/25 hover:bg-white">
              {/* Hover Gradient */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-r from-primary/10 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
              />

              {/* Animated Icon */}
              <lord-icon
                src={benefit.icon}
                trigger="loop"
                delay="2500"
                colors="primary:#007f9c,secondary:#0dc3ea"
                aria-hidden="true"
                className="shrink-0 motion-reduce:hidden"
                style={{
                  width: "32px",
                  height: "32px",
                }}
              />

              <span className="font-sans text-sm font-medium whitespace-nowrap text-secondary sm:text-[15px]">
                {benefit.title}
              </span>
            </div>

            {/* Decorative Diamond */}
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rotate-45 rounded-[1px] bg-primary/40"
            />
          </div>
        ))}
      </Marquee>

      <style jsx global>{`
        @media (prefers-reduced-motion: reduce) {
          .benefits-marquee .rfm-marquee {
            animation-play-state: paused !important;
          }

          .benefits-marquee {
            overflow-x: auto !important;
          }
        }
      `}</style>
    </section>
  );
}
