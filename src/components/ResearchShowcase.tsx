"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, Ref } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const checks = [
  {
    id: "01",
    icon: "/icons/search.json",
    title: "Identification",
    detail: "HPLC + LC-MS",
    position: "lg:left-[8%] lg:top-0",
  },
  {
    id: "02",
    icon: "/icons/pure.json",
    title: "Purity",
    detail: "Chromatographic analysis",
    position: "lg:right-[8%] lg:top-0",
  },
  {
    id: "03",
    icon: "/icons/content.json",
    title: "Net Content",
    detail: "Measured mass per vial",
    position: "lg:left-0 lg:top-[35%]",
  },
  {
    id: "04",
    icon: "/icons/endotoxins.json",
    title: "Endotoxins",
    detail: "Bacterial endotoxin screen",
    position: "lg:right-0 lg:top-[35%]",
  },
  {
    id: "05",
    icon: "/icons/sterility.json",
    title: "Sterility",
    detail: "Laboratory screening",
    position: "lg:left-[8%] lg:bottom-0",
  },
  {
    id: "06",
    icon: "/icons/varified.json",
    title: "Lot Traceability",
    detail: "Batch certificate matching",
    position: "lg:right-[8%] lg:bottom-0",
  },
];

/* =====================================
   CIRCULAR VERIFICATION CARD
===================================== */

function VerificationCard({
  item,
  cardRef,
}: {
  item: (typeof checks)[number];
  cardRef: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={cardRef}
      className={`relative flex min-w-0 justify-center lg:absolute ${item.position}`}
    >
      <article className="verification-card group hero-glass relative isolate flex aspect-square w-full max-w-44 flex-col items-center justify-center overflow-hidden rounded-full border border-primary/20 px-3 text-center shadow-sm transition-[border-color,box-shadow,translate] duration-500 ease-out hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_15px_35px_-15px_rgba(45,183,176,0.3)] sm:max-w-52 sm:px-5 lg:w-52 lg:max-w-none">
        {/* Continuous Running Border */}
        <span
          aria-hidden="true"
          className="feature-snake-border pointer-events-none absolute inset-0 z-20 rounded-full"
          style={
            {
              "--card-index": Number(item.id),
            } as CSSProperties
          }
        />

        {/* Animated Lordicon */}
        <div
          aria-hidden="true"
          className="relative flex size-11 shrink-0 items-center justify-center rounded-full border border-white bg-white/65 shadow-sm transition-all duration-500 group-hover:-translate-y-1 group-hover:bg-white sm:size-14"
        >
          <lord-icon
            src={item.icon}
            trigger="loop"
            delay="2000"
            colors="primary:#168b89,secondary:#2db7b0"
            className="size-8 sm:size-10"
          />
        </div>

        {/* Content */}
        <h3 className="font-heading relative mt-3 text-sm leading-tight font-bold tracking-tight text-dark transition-colors duration-300 group-hover:text-primary-dark sm:text-lg">
          {item.title}
        </h3>

        <p className="relative mt-1.5 max-w-32 text-[10px] leading-relaxed text-dark/65 sm:max-w-36 sm:text-xs">
          {item.detail}
        </p>
      </article>
    </div>
  );
}

/* =====================================
   CENTRAL ANIMATED LOGO
===================================== */

function VerificationLogo({ logoRef }: { logoRef: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={logoRef}
      className="relative flex size-52 shrink-0 items-center justify-center sm:size-64 lg:size-80"
    >
      {/* Outer Static Orbit */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full border border-primary/15"
      />

      {/* First Rotating Orbit */}
      <div
        aria-hidden="true"
        className="verification-orbit absolute inset-2 rounded-full border border-dashed border-primary/40"
      >
        <span className="absolute top-0 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />

        <span className="absolute right-0 bottom-1/4 size-2 rounded-full bg-primary-dark" />
      </div>

      {/* Second Rotating Orbit */}
      <div
        aria-hidden="true"
        className="verification-orbit-reverse absolute inset-5 rounded-full border border-primary/20"
      >
        <span className="absolute top-1/2 -left-1 size-2 rounded-full bg-primary" />

        <span className="absolute right-1/4 bottom-0 size-1.5 rounded-full bg-primary-dark" />
      </div>

      {/* Logo Glass Circle */}
      <div className="hero-glass relative isolate flex size-[72%] items-center justify-center overflow-hidden rounded-full border border-white shadow-[0_15px_45px_-15px_rgba(45,183,176,0.3)]">
        {/* Animated Snake Border */}
        <span
          aria-hidden="true"
          className="feature-snake-border pointer-events-none absolute inset-0 z-20 rounded-full"
        />

        {/* Website Logo */}
        <div className="relative h-[65%] w-[85%]">
          <Image
            src="/assets-a/ascendbiologic.png"
            alt="T² Research Labs"
            fill
            sizes="(max-width: 640px) 160px, 240px"
            className="object-contain"
          />
        </div>
      </div>
    </div>
  );
}

/* =====================================
   LAB VERIFICATION SECTION
===================================== */

export default function LabVerification() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);

  const animationCompletedRef = useRef(false);

  const [connections, setConnections] = useState<
    ({ d: string; x: number; y: number } | null)[]
  >([]);

  const [dimensions, setDimensions] = useState({
    width: 0,
    height: 0,
  });

  /* Calculate Connection Lines */

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const logo = logoRef.current;

    if (!stage || !logo) return;

    let frame = 0;

    const updateConnections = () => {
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        const stageRect = stage.getBoundingClientRect();
        const logoRect = logo.getBoundingClientRect();

        const isMobile = window.innerWidth < 1024;

        const startX = logoRect.left + logoRect.width / 2 - stageRect.left;

        const startY = logoRect.top + logoRect.height / 2 - stageRect.top;

        const paths = checks.map((_, index) => {
          const card = cardRefs.current[index];

          if (!card) return null;

          const rect = card.getBoundingClientRect();

          const cardX = rect.left + rect.width / 2 - stageRect.left;

          const cardY = rect.top + rect.height / 2 - stageRect.top;

          const dx = cardX - startX;
          const dy = cardY - startY;

          const distance = Math.hypot(dx, dy) || 1;

          const directionX = dx / distance;
          const directionY = dy / distance;

          const cardRadius = Math.min(rect.width, rect.height) / 2;

          const logoRadius = logoRect.width * 0.36;

          const fromX = startX + directionX * logoRadius;
          const fromY = startY + directionY * logoRadius;

          const endX = cardX - directionX * cardRadius;
          const endY = cardY - directionY * cardRadius;

          const d = isMobile
            ? `
                M ${fromX} ${fromY}
                C ${fromX} ${fromY + 60},
                  ${endX} ${endY - 40},
                  ${endX} ${endY}
              `
            : `
                M ${fromX} ${fromY}
                C ${fromX + (endX - fromX) * 0.45} ${fromY},
                  ${endX - (endX - fromX) * 0.25} ${endY},
                  ${endX} ${endY}
              `;

          return {
            d,
            x: endX,
            y: endY,
          };
        });

        setDimensions({
          width: stageRect.width,
          height: stageRect.height,
        });

        setConnections(paths);
      });
    };

    updateConnections();

    const observer = new ResizeObserver(updateConnections);

    observer.observe(stage);
    observer.observe(logo);

    cardRefs.current.forEach((card) => {
      if (card) observer.observe(card);
    });

    window.addEventListener("resize", updateConnections);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();

      window.removeEventListener("resize", updateConnections);
    };
  }, []);

  /* GSAP Connection Animation */

  useEffect(() => {
    if (connections.length !== checks.length) return;
    if (connections.some((connection) => !connection)) return;

    const elements = checks.map((_, index) => ({
      card: cardRefs.current[index]?.querySelector(".verification-card"),
      path: pathRefs.current[index],
      dot: dotRefs.current[index],
    }));

    const completeElements = elements.filter(
      (
        entry
      ): entry is {
        card: Element;
        path: SVGPathElement;
        dot: SVGCircleElement;
      } => Boolean(entry.card && entry.path && entry.dot)
    );

    if (completeElements.length !== checks.length) {
      return;
    }

    const ctx = gsap.context(() => {
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (reducedMotion || animationCompletedRef.current) {
        completeElements.forEach(({ card, path, dot }) => {
          gsap.set(card, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
          });

          gsap.set(path, {
            strokeDasharray: "none",
            strokeDashoffset: 0,
          });

          gsap.set(dot, {
            autoAlpha: 1,
          });
        });

        return;
      }

      completeElements.forEach(({ card, path, dot }) => {
        const length = path.getTotalLength();

        gsap.set(card, {
          autoAlpha: 0,
          y: 20,
          scale: 0.9,
        });

        gsap.set(path, {
          strokeDasharray: length,
          strokeDashoffset: length,
        });

        gsap.set(dot, {
          autoAlpha: 0,
        });
      });

      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: stageRef.current,
          start: "top 65%",
          once: true,
        },

        onComplete: () => {
          animationCompletedRef.current = true;
        },
      });

      completeElements.forEach(({ card, path, dot }, index) => {
        const start = index * 0.2;

        timeline.to(
          path,
          {
            strokeDashoffset: 0,
            duration: 0.75,
            ease: "power2.inOut",
          },
          start
        );

        timeline.to(
          dot,
          {
            autoAlpha: 1,
            duration: 0.2,
          },
          start + 0.5
        );

        timeline.to(
          card,
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            ease: "back.out(1.4)",
          },
          start + 0.4
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [connections]);

  return (
    <section
      ref={sectionRef}
      id="lab-verification"
      aria-labelledby="verification-title"
      className="relative isolate overflow-hidden bg-white px-4 py-12 sm:px-6 md:py-14 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header className="mx-auto max-w-4xl text-center">
          <h2
            id="verification-title"
            data-aos="fade-up"
            className="section-heading"
          >
            Six Checks.{" "}
            <span className="text-primary">One Clearer Record.</span>
          </h2>

          <p
            data-aos="fade-up"
            data-aos-delay="100"
            className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base"
          >
            Explore the analytical checks that help document research compounds
            and their batch-specific information.
          </p>
        </header>

        {/* Verification Stage */}
        <div
          ref={stageRef}
          className="relative mx-auto mt-10 flex max-w-5xl flex-col items-center lg:mt-6 lg:block lg:h-[650px]"
        >
          {/* Animated Connection Lines */}
          {dimensions.width > 0 && connections.length === checks.length && (
            <svg
              viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible"
            >
              {connections.map((connection, index) => {
                if (!connection) return null;

                return (
                  <g key={checks[index].id}>
                    {/* Background Track */}
                    <path
                      d={connection.d}
                      fill="none"
                      stroke="var(--color-primary)"
                      strokeWidth="1.5"
                      strokeOpacity="0.15"
                    />

                    {/* Animated Line */}
                    <path
                      ref={(element) => {
                        pathRefs.current[index] = element;
                      }}
                      d={connection.d}
                      fill="none"
                      stroke="var(--color-primary)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />

                    {/* Endpoint */}
                    <circle
                      ref={(element) => {
                        dotRefs.current[index] = element;
                      }}
                      cx={connection.x}
                      cy={connection.y}
                      r="4"
                      fill="var(--color-primary-dark)"
                      stroke="white"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>
          )}

          {/* Central Logo */}
          <div className="relative z-10 flex flex-col items-center lg:absolute lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2">
            <VerificationLogo logoRef={logoRef} />
          </div>

          {/* Circular Verification Cards */}
          <div className="relative z-10 mt-10 grid w-full grid-cols-2 items-stretch gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-8 lg:pointer-events-none lg:mt-0 lg:block lg:h-full lg:[&>div]:pointer-events-auto">
            {checks.map((item, index) => (
              <VerificationCard
                key={item.id}
                item={item}
                cardRef={(element) => {
                  cardRefs.current[index] = element;
                }}
              />
            ))}
          </div>
        </div>

        {/* Bottom Content */}
        <div
          data-aos="fade-up"
          className="mx-auto mt-12 max-w-2xl text-center lg:mt-10"
        >
          <h3 className="font-heading text-2xl font-semibold tracking-tight text-dark sm:text-3xl">
            Follow the Lot.{" "}
            <span className="text-primary">Verify the Record.</span>
          </h3>
        </div>
      </div>
    </section>
  );
}
