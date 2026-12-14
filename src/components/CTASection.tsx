"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

const vials = [
  {
    image: "/prod-pngs/ghk.png",
    position: "left-[8%] top-[9%] z-20",
    rotation: -12,
    duration: 3.4,
  },
  {
    image: "/prod-pngs/klow.png",
    position: "left-[24%] top-0 z-30",
    rotation: -4,
    duration: 3.8,
  },
  {
    image: "/prod-pngs/glow.png",
    position: "left-[40%] top-[2%] z-40",
    rotation: 5,
    duration: 3.6,
  },
  {
    image: "/prod-pngs/bpc.png",
    position: "left-[56%] top-[9%] z-20",
    rotation: 13,
    duration: 4.1,
  },
];

const particles = Array.from({ length: 24 }, (_, index) => ({
  id: index,
  left: (index * 37.7) % 100,
  top: (index * 23.3) % 100,
  size: 3 + ((index * 7) % 11),
  duration: 4 + ((index * 1.7) % 5),
  delay: (index * 0.35) % 4,
}));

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

export default function ResearchCTA() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;

    if (!section) return;

    const mm = gsap.matchMedia();

    mm.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const select = gsap.utils.selector(section);

        /* Entrance Animation — text and vials each wait until they are
           actually on screen (on mobile the vials sit below the text). */

        gsap.from(select(".research-cta-content"), {
          y: 24,
          autoAlpha: 0,
          duration: 0.85,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: {
            trigger: select(".research-cta-copy")[0] ?? section,
            start: "top 75%",
            once: true,
          },
        });

        /* Vials rise in, then begin floating once they have landed */

        const startFloating = () => {
          select(".research-vial-inner").forEach((element, index) => {
            gsap.to(element, {
              y: index % 2 === 0 ? -13 : 9,
              x: index % 2 === 0 ? -3 : 3,
              rotation: index % 2 === 0 ? -2.5 : 2.5,
              duration: vials[index].duration,
              delay: index * 0.25,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
            });
          });
        };

        gsap.from(select(".research-vial"), {
          y: 65,
          scale: 0.88,
          autoAlpha: 0,
          duration: 1.1,
          stagger: 0.13,
          ease: "back.out(1.25)",
          onComplete: startFloating,
          scrollTrigger: {
            trigger: select(".research-vials")[0] ?? section,
            start: "top 70%",
            once: true,
          },
        });

        /* Animated Aurora Background */

        gsap.to(select(".research-aurora"), {
          xPercent: 18,
          yPercent: -12,
          scale: 1.15,
          duration: 8,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });

        /* Moving Glass Light Beams */

        gsap.to(select(".research-light-beam"), {
          xPercent: 25,
          opacity: 0.7,
          duration: 6,
          repeat: -1,
          yoyo: true,
          stagger: 0.8,
          ease: "sine.inOut",
        });

        /* Slow Orbital Rotation */

        gsap.to(select(".research-orbit"), {
          rotation: 360,
          duration: 45,
          repeat: -1,
          ease: "none",
          transformOrigin: "50% 50%",
        });

        /* Floating Ambient Particles */

        select(".research-particle").forEach((element, index) => {
          const particle = particles[index];

          gsap.to(element, {
            y: -50 - (index % 4) * 12,
            x: index % 2 === 0 ? 18 : -18,
            opacity: 0.15,
            scale: 0.65,
            duration: particle.duration,
            delay: particle.delay,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          });
        });
      },
      section
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="research-cta-heading"
      className="relative isolate w-full overflow-hidden pt-10 sm:pt-14 lg:pt-20"
    >
      {/* Full Width Banner */}
      <div className="relative isolate w-full">
        {/* Top Left Molecule */}
        <Molecule className="absolute top-[-10px] left-[-35px] w-[250px] rotate-12 text-primary opacity-20 sm:w-[340px] lg:top-[-15px] lg:left-[-40px] lg:w-[430px] lg:opacity-30" />

        {/* Bottom Right Molecule */}
        <Molecule className="absolute right-[-25px] bottom-[-25px] w-[270px] rotate-[190deg] text-primary opacity-20 sm:right-[-35px] sm:bottom-[-35px] sm:w-[370px] lg:right-[-35px] lg:bottom-[-40px] lg:w-[460px] lg:opacity-30" />
        {/* Premium Light Background */}
        {/* Premium Balanced Light Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 overflow-hidden bg-linear-to-br from-primary/25 via-primary/10 to-primary/40"
        >
          {/* Balanced Left Aurora */}
          <div className="absolute -top-[60%] -left-[15%] h-[220%] w-[65%] rounded-full bg-[radial-gradient(ellipse_at_center,var(--color-primary)_0%,transparent_70%)] opacity-15 blur-[80px]" />

          {/* Moving Right Aurora */}
          <div className="research-aurora absolute -top-[90%] -right-[10%] h-[250%] w-[70%] rounded-full bg-[radial-gradient(ellipse_at_center,var(--color-primary)_0%,transparent_68%)] opacity-25 blur-[60px]" />

          {/* Soft Bottom Reflections */}
          <div className="absolute -right-[10%] -bottom-[100%] aspect-square w-[65%] rounded-full bg-primary/20 blur-[100px]" />

          <div className="absolute -bottom-[120%] -left-[15%] aspect-square w-[60%] rounded-full bg-primary-dark/10 blur-[90px]" />

          {/* Soft Center Reflection */}
          <div className="absolute top-0 left-[30%] h-full w-[40%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.25),transparent_75%)]" />

          {/* Scientific Grid */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,127,156,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,127,156,0.055)_1px,transparent_1px)] bg-size-[48px_48px] mask-[linear-gradient(to_right,black_0%,transparent_35%,black_100%)]" />

          {/* Animated Glass Light Beams */}
          <div className="research-light-beam absolute -top-1/2 left-[40%] h-[200%] w-[12%] rotate-[35deg] bg-linear-to-r from-transparent via-white/35 to-transparent opacity-50" />

          <div className="research-light-beam absolute -top-1/2 left-[59%] h-[200%] w-[18%] rotate-[35deg] bg-linear-to-r from-transparent via-white/25 to-transparent opacity-40" />

          <div className="research-light-beam absolute -top-1/2 right-[5%] h-[200%] w-[8%] rotate-[35deg] bg-linear-to-r from-transparent via-white/30 to-transparent opacity-50" />

          {/* Scientific Orbital Rings */}
          <div className="research-orbit absolute top-1/2 right-[3%] aspect-square w-[52%] -translate-y-1/2 rounded-full border border-primary/20">
            <div className="absolute inset-[7%] rounded-full border border-primary/15" />

            <div className="absolute inset-[15%] rounded-full border border-dashed border-primary/25" />

            <span className="absolute top-[14%] left-[15%] size-2 rounded-full bg-primary/70 shadow-[0_0_10px_var(--color-primary)]" />

            <span className="absolute right-[6%] bottom-[25%] size-3 rounded-full bg-white shadow-[0_0_15px_var(--color-primary)]" />
          </div>

          {/* Decorative Left Rings */}
          <div className="absolute -top-[110%] -left-[25%] aspect-square w-[65%] rounded-full border border-primary/10" />

          <div className="absolute -top-[100%] -left-[20%] aspect-square w-[55%] rounded-full border-[25px] border-white/15" />

          {/* Decorative Right Glass Rings */}
          <div className="absolute -right-[15%] -bottom-[180%] aspect-square w-[80%] rounded-full border-[45px] border-white/20" />

          <div className="absolute -right-[10%] -bottom-[170%] aspect-square w-[75%] rounded-full border border-primary/20" />

          {/* Floating Glass Particles */}
          {particles.map((particle) => (
            <span
              key={particle.id}
              className="research-particle absolute rounded-full border border-primary/20 bg-linear-to-br from-white to-primary/40 shadow-[0_0_8px_rgba(13,195,234,0.15)]"
              style={{
                left: `${particle.left}%`,
                top: `${particle.top}%`,
                width: particle.size,
                height: particle.size,
                opacity: 0.45 + (particle.id % 4) * 0.12,
              }}
            />
          ))}

          {/* Fine Top Highlight */}
          <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-primary/10 via-white/80 to-primary/20" />

          {/* Fine Bottom Highlight */}
          <div className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-primary/15 via-primary/30 to-primary/15" />
        </div>

        {/* =====================================
            BANNER LAYOUT
        ===================================== */}

        <div className="relative mx-auto grid w-full items-center lg:min-h-[320px] lg:grid-cols-[0.44fr_0.56fr] xl:min-h-[350px]">
          {/* Left Content */}

          <div className="research-cta-copy relative z-20 min-w-0 px-5 pt-9 pb-2 text-center sm:px-10 sm:pt-12 lg:py-10 lg:pr-0 lg:pl-[max(3rem,calc((100vw-1280px)/2))] lg:text-left">
            <h2
              id="research-cta-heading"
              className="research-cta-content font-heading text-[clamp(2rem,3vw,3.1rem)] font-bold leading-[1.13] tracking-[-0.04em] text-secondary"
            >
              Precision in Every Vial.
              <span className="block bg-linear-to-r from-primary-dark to-primary bg-clip-text text-transparent">
                Confidence in Research.
              </span>
            </h2>

            <p className="research-cta-content mx-auto mt-4 max-w-lg font-sans text-sm leading-relaxed sm:text-base lg:mx-0 lg:text-lg">
              Discover premium research compounds backed by quality and
              transparency.
            </p>

            {/* CTA Button */}

            <div className="research-cta-content mt-6">
              <Link href="/shop" className="btn-primary">
                Explore Collection
                <ArrowUpRight size={19} strokeWidth={1.7} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* =====================================
              LARGE FOUR-VIAL COMPOSITION
          ===================================== */}

          <figure
            aria-hidden="true"
            className="research-vials pointer-events-none relative mx-auto mt-5 h-[240px] w-full max-w-[440px] select-none sm:h-[330px] sm:max-w-[580px] lg:absolute lg:-top-16 lg:right-[2%] lg:bottom-0 lg:mt-0 lg:h-auto lg:w-[53%] lg:max-w-[900px] xl:-top-20"
          >
            {/* Product Backlight */}

            <div className="relative isolate w-full overflow-hidden pt-8 sm:pt-12 lg:pt-20 xl:pt-24" />

            {/* Four Overlapping Vials */}

            {vials.map((vial, index) => (
              <div
                key={vial.image}
                className={`research-vial absolute h-[94%] w-[39%] ${vial.position}`}
              >
                {/* Independent Floating Wrapper */}

                <div className="research-vial-inner relative size-full">
                  <Image
                    src={vial.image}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 155px, (max-width: 1024px) 205px, 300px"
                    style={{
                      transform: `rotate(${vial.rotation}deg)`,
                    }}
                    className="object-contain drop-shadow-[0_18px_20px_rgba(0,15,25,0.22)]"
                  />
                </div>
              </div>
            ))}

            {/* Soft Product Ground Reflection */}

            <div className="absolute right-[8%] bottom-[3%] -z-10 h-5 w-[85%] rounded-[50%] bg-black/25 blur-xl" />
          </figure>
        </div>
      </div>
    </section>
  );
}
