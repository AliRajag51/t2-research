"use client";

import { useLayoutEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { QrCode, Hash, ArrowUpRight } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

const verificationSteps = [
  {
    icon: QrCode,
    title: "Scan the QR Code",
    description:
      "Scan the QR code on your vial to access its corresponding Certificate of Analysis.",
  },
  {
    icon: Hash,
    title: "Verify the Batch Details",
    description:
      "Match the batch number printed on your vial with the information listed on the certificate.",
  },
];

const particles = Array.from({ length: 48 }, (_, index) => ({
  id: index,
  type: index % 4 === 0 ? "ball" : index % 3 === 0 ? "sparkle" : "snowflake",
  left: (index * 37.7) % 100,
  size: 8 + ((index * 7) % 25),
  duration: 14 + ((index * 3.7) % 16),
  progress: ((index * 13) % 100) / 100,
  drift: index % 2 === 0 ? 65 : -65,
  opacity: 0.45 + (index % 5) * 0.1,
}));

export default function ProductVerification() {
  const sectionRef = useRef<HTMLElement>(null);
  const diagramRef = useRef<HTMLDivElement>(null);
  const productRef = useRef<HTMLDivElement>(null);

  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const diagram = diagramRef.current;
    const product = productRef.current;

    if (!section || !diagram || !product) return;

    const media = gsap.matchMedia();

    /* =========================================
       SVG CONNECTIONS: BOTTLE → CARDS
    ========================================= */

    function updateConnections() {
      if (!diagram || !product) return;
      if (window.innerWidth < 1024) return;

      const container = diagram.getBoundingClientRect();
      const vial = product.getBoundingClientRect();

      const firstCard = cardRefs.current[0]?.getBoundingClientRect();
      const secondCard = cardRefs.current[1]?.getBoundingClientRect();

      if (!firstCard || !secondCard) return;

      const firstCenterY = firstCard.top + firstCard.height / 2 - container.top;

      const secondCenterY =
        secondCard.top + secondCard.height / 2 - container.top;

      // One shared origin, centered vertically between both cards.
      const startX = vial.left - container.left + vial.width * 0.79;

      const startY = (firstCenterY + secondCenterY) / 2;

      verificationSteps.forEach((_, index) => {
        const card = cardRefs.current[index];

        if (!card) return;

        const rect = card.getBoundingClientRect();

        const endX = rect.left - container.left;
        const endY = rect.top + rect.height / 2 - container.top;

        const dx = endX - startX;

        // Balanced, smooth Bézier curves.
        const path = `
      M ${startX} ${startY}
      C ${startX + dx * 0.45} ${startY},
        ${endX - dx * 0.45} ${endY},
        ${endX} ${endY}
    `;

        pathRefs.current[index]?.setAttribute("d", path);

        dotRefs.current[index]?.setAttribute("cx", String(endX));
        dotRefs.current[index]?.setAttribute("cy", String(endY));
      });
    }

    updateConnections();

    const observer = new ResizeObserver(updateConnections);

    observer.observe(diagram);
    observer.observe(product);

    cardRefs.current.forEach((card) => {
      if (card) observer.observe(card);
    });

    window.addEventListener("resize", updateConnections);

    /* =========================================
       GSAP ANIMATIONS
    ========================================= */

    media.add(
      {
        animate: "(prefers-reduced-motion: no-preference)",
        reduced: "(prefers-reduced-motion: reduce)",
      },
      (context) => {
        const paths = pathRefs.current.filter(
          (element): element is SVGPathElement => element !== null
        );

        const dots = dotRefs.current.filter(
          (element): element is SVGCircleElement => element !== null
        );

        const snowElements = gsap.utils.toArray<HTMLElement>(
          ".verification-particle",
          section
        );

        if (context.conditions?.reduced) {
          gsap.set(paths, {
            attr: { "stroke-dashoffset": 0 },
          });

          gsap.set(dots, { opacity: 1 });
          gsap.set(snowElements, { opacity: 0 });

          return;
        }

        /* Initial Line State */

        gsap.set(paths, {
          attr: { "stroke-dashoffset": 1 },
        });

        gsap.set(dots, { opacity: 0 });

        /* =========================================
           SCROLL ENTRANCE
        ========================================= */

        const entrance = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top 60%",
            once: true,
          },
        });

        entrance
          .from(".verification-reveal", {
            y: 20,
            opacity: 0,
            duration: 0.75,
            stagger: 0.1,
            ease: "power3.out",
          })
          .from(
            product,
            {
              opacity: 0,
              duration: 0.9,
              ease: "power2.out",
            },
            "-=0.65"
          )
          .from(
            ".verification-step",
            {
              opacity: 0,
              duration: 0.65,
              stagger: 0.12,
              ease: "power2.out",
            },
            "-=0.5"
          )

          // Draw from the bottle toward the cards.
          .to(
            paths,
            {
              attr: { "stroke-dashoffset": 0 },
              duration: 1.3,
              stagger: 0.15,
              ease: "power2.inOut",
            },
            "-=0.15"
          )

          // Reveal connection dots on arrival.
          .to(
            dots,
            {
              opacity: 1,
              duration: 0.35,
              stagger: 0.1,
              ease: "power2.out",
            },
            "-=0.2"
          );

        /* =========================================
           CONTINUOUS SNOWFALL & FLOATING BALLS
        ========================================= */

        const snowfallAnimations = snowElements.map((element, index) => {
          const config = particles[index];

          const animation = gsap.fromTo(
            element,
            {
              y: -50,
              x: -config.drift / 2,
              rotation: 0,
              opacity: config.opacity,
            },
            {
              y: () => section.clientHeight + 70,
              x: config.drift,
              rotation: index % 2 === 0 ? 180 : -180,
              duration: config.duration,
              repeat: -1,
              repeatRefresh: true,
              ease: "none",
              paused: true,
            }
          );

          // Immediately distribute particles throughout
          // the entire section.
          animation.progress(config.progress);

          return animation;
        });

        /* =========================================
           GENTLE BOTTLE FLOATING
        ========================================= */

        const floatingAnimation = gsap.to(product, {
          y: -7,
          duration: 3.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          paused: true,
          onUpdate: updateConnections,
        });

        /* =========================================
           PAUSE ANIMATIONS WHEN OFFSCREEN
        ========================================= */

        let visible = false;
        let ready = false;

        function updatePlayback() {
          snowfallAnimations.forEach((animation) => {
            animation.paused(!visible);
          });

          floatingAnimation.paused(!visible || !ready);
        }

        entrance.eventCallback("onComplete", () => {
          ready = true;

          updateConnections();
          updatePlayback();
        });

        const visibilityTrigger = ScrollTrigger.create({
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => {
            visible = self.isActive;
            updatePlayback();
          },
        });

        visible = visibilityTrigger.isActive;

        updatePlayback();
      },
      section
    );

    return () => {
      media.revert();
      observer.disconnect();

      window.removeEventListener("resize", updateConnections);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="verification-heading"
      className="relative isolate overflow-hidden border-y border-primary/15 bg-linear-to-br from-primary/25 via-accent-light to-primary/15 px-4 py-12 sm:px-6 md:py-16 lg:px-8 lg:py-20"
    >
      {/* =========================================
          PREMIUM BACKGROUND
      ========================================= */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_10%_0%,rgba(13,195,234,0.22),transparent_50%),radial-gradient(ellipse_at_90%_100%,rgba(0,127,156,0.12),transparent_55%)]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.55),transparent_75%)]"
      />

      {/* =========================================
          VISIBLE SNOWFALL & FLOATING BALLS
      ========================================= */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden"
      >
        {particles.map((particle) => (
          <span
            key={particle.id}
            className="verification-particle absolute top-0 block opacity-0"
            style={{
              left: `${particle.left}%`,
              width: particle.size,
              height: particle.size,
              willChange: "transform",
            }}
          >
            {particle.type === "ball" ? (
              /* Soft Diamond Sparkles */
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className={`size-full ${
                  particle.id % 3 === 0
                    ? "text-primary/70"
                    : particle.id % 3 === 1
                      ? "text-primary-light/50"
                      : "text-white"
                } drop-shadow-[0_0_6px_rgba(13,195,234,0.3)]`}
              >
                <path d="M12 0Q13.5 10.5 24 12Q13.5 13.5 12 24Q10.5 13.5 0 12Q10.5 10.5 12 0Z" />
              </svg>
            ) : particle.type === "sparkle" ? (
              /* Bright Magical Sparkles */

              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className={`size-full ${
                  particle.id % 2 === 0 ? "text-primary/60" : "text-white"
                } drop-shadow-[0_0_4px_rgba(13,195,234,0.35)]`}
              >
                <path d="M12 0C13.5 8.5 15.5 10.5 24 12C15.5 13.5 13.5 15.5 12 24C10.5 15.5 8.5 13.5 0 12C8.5 10.5 10.5 8.5 12 0Z" />
              </svg>
            ) : (
              /* Detailed Snowflakes */

              <svg
                viewBox="0 0 32 32"
                fill="none"
                className={`size-full ${
                  particle.id % 2 === 0 ? "text-white" : "text-primary-dark/50"
                } drop-shadow-[0_0_4px_rgba(13,195,234,0.25)]`}
              >
                {[0, 60, 120, 180, 240, 300].map((angle) => (
                  <g
                    key={angle}
                    transform={`rotate(${angle} 16 16)`}
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M16 16V2" />
                    <path d="M12 6L16 10L20 6" />
                    <path d="M11 11L16 15L21 11" />
                  </g>
                ))}
              </svg>
            )}
          </span>
        ))}
      </div>

      {/* =========================================
          MAIN LAYOUT
      ========================================= */}

      <div
        ref={diagramRef}
        className="relative isolate mx-auto grid max-w-7xl grid-cols-1 items-center gap-y-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-x-20 lg:gap-y-0 xl:gap-x-24"
      >
        {/* =========================================
            ELEGANT SVG CONNECTION LINES
        ========================================= */}

        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 hidden size-full overflow-visible lg:block"
        >
          {verificationSteps.map((step, index) => (
            <g key={step.title}>
              {/* Clean Static Curved Line */}

              <path
                ref={(element) => {
                  pathRefs.current[index] = element;
                }}
                pathLength={1}
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="2"
                strokeOpacity="0.85"
                strokeDasharray="1 1"
                strokeLinecap="round"
              />

              {/* Solid Card Endpoint */}

              <circle
                ref={(element) => {
                  dotRefs.current[index] = element;
                }}
                r="4.5"
                fill="var(--color-primary)"
                stroke="white"
                strokeWidth="1.8"
              />
            </g>
          ))}
        </svg>

        {/* =========================================
            SECTION HEADER
        ========================================= */}

        <header className="relative z-20 min-w-0 text-center lg:col-start-2 lg:row-start-1 lg:text-left">
          <h2
            id="verification-heading"
            className="verification-reveal section-heading"
          >
            How to verify{" "}
            <span className="bg-linear-to-r from-primary-dark to-primary bg-clip-text text-transparent">
              each product.
            </span>
          </h2>

          <p className="verification-reveal mx-auto mt-4 max-w-3xl font-sans text-md leading-[1.8] text-muted md:text-xl lg:mx-0">
            Each compound comes with a scannable QR code and batch details for
            easy access to its testing information.
          </p>
        </header>

        {/* =========================================
            PRODUCT VISUAL
        ========================================= */}

        <figure className="relative z-10 flex min-w-0 flex-col items-center justify-center lg:col-start-1 lg:row-span-3 lg:row-start-1">
          {/* Product Atmosphere */}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-full max-w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60 blur-3xl"
          />

          {/* Floating Bottle */}

          <div
            ref={productRef}
            className="relative aspect-[0.67] w-[170px] max-w-full sm:w-[220px] lg:w-[260px] xl:w-[300px]"
          >
            <Image
              src="/assets-t/verification-vial.png"
              alt="Research vial with QR code and batch verification details"
              fill
              sizes="(max-width: 640px) 170px, (max-width: 1024px) 220px, 300px"
              className="object-contain drop-shadow-[0_16px_20px_rgba(0,127,156,0.15)]"
            />
          </div>

          {/* Soft Product Shadow */}

          <div
            aria-hidden="true"
            className="h-3 w-[100px] rounded-[50%] bg-primary-dark/15 blur-md lg:w-[150px]"
          />

          <figcaption className="mt-4 text-center font-sans text-xs italic text-muted sm:text-sm">
            For demonstration purposes only.
          </figcaption>
        </figure>

        {/* =========================================
            CONNECTED VERIFICATION CARDS
        ========================================= */}

        <ol className="relative z-20 mt-2 min-w-0 space-y-4 lg:col-start-2 lg:row-start-2 lg:mt-7">
          {verificationSteps.map(
            ({ icon: Icon, title, description }, index) => (
              <li
                key={title}
                ref={(element) => {
                  cardRefs.current[index] = element;
                }}
                className="verification-step group relative flex items-center gap-4 rounded-2xl border border-white/90 bg-linear-to-br from-white via-white/95 to-accent-light/80 p-4 shadow-[0_4px_20px_rgba(0,127,156,0.045)] transition-[border-color,background-color] duration-500 hover:border-primary/40 sm:gap-5 sm:rounded-3xl sm:p-5 lg:p-6"
              >
                {/* Connection Port */}

                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -left-[5px] hidden size-2.5 -translate-y-1/2 rounded-full border-[1.5px] border-white bg-primary lg:block"
                />
                {/* Icon */}

                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-linear-to-br from-primary/15 to-primary/5 text-primary-dark transition-colors duration-500 group-hover:bg-primary/20 sm:size-15 sm:rounded-2xl">
                  <Icon
                    size={28}
                    strokeWidth={1.6}
                    aria-hidden="true"
                    className="max-sm:size-6"
                  />
                </div>

                {/* Card Content */}

                <div className="min-w-0 flex-1">
                  <h3 className="font-heading text-base font-bold leading-snug text-secondary transition-colors duration-300 group-hover:text-primary-dark sm:text-xl">
                    {title}
                  </h3>

                  <p className="mt-1.5 font-sans text-sm leading-relaxed text-muted sm:text-[15px]">
                    {description}
                  </p>
                </div>
              </li>
            )
          )}
        </ol>

        {/* =========================================
            CTA
        ========================================= */}

        <div className="verification-reveal relative z-20 mt-2 flex justify-center lg:col-start-2 lg:row-start-3 lg:mt-7 lg:justify-start">
          <Link href="/coa" className="btn-primary">
            View Full COA Archive
            <ArrowUpRight size={19} strokeWidth={1.7} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
