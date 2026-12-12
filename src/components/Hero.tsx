"use client";

import { useLayoutEffect, useRef } from "react";
import Image from "next/image";

const WIDTH = 640;
const HEIGHT = 580;

const ENTRANCE_STAGGER = 0.035;
const ENTRANCE_DURATION = 1.24;
const FALL_DURATION = 0.64;

function entranceOffset(index: number, elapsed: number, drop: number) {
  const t = Math.max(0, elapsed - index * ENTRANCE_STAGGER);
  const stretch = index === 1 ? 36 : 30;
  const recoil = index === 1 ? 24 : 19;
  const smooth = (p: number) => p * p * (3 - 2 * p);
  const mix = (a: number, b: number, p: number) => a + (b - a) * p;

  // Accelerate from fully outside the viewport, then stretch the cord.
  if (t < FALL_DURATION) {
    return mix(-drop, stretch, smooth(t / FALL_DURATION));
  }
  // Visible upward recoil followed by a smaller secondary bounce.
  if (t < 0.86) {
    return mix(stretch, -recoil, smooth((t - FALL_DURATION) / 0.22));
  }
  if (t < 1.04) {
    return mix(-recoil, 8, smooth((t - 0.86) / 0.18));
  }
  if (t < ENTRANCE_DURATION) {
    return mix(8, 0, smooth((t - 1.04) / 0.2));
  }
  return 0;
}

const products = [
  {
    name: "Epitalon",
    image: "/prod-pngs/epita.png",
    anchorX: 150,
    length: 100,
    width: 205,
    height: 345,
    phase: 0,
  },
  {
    name: "GHK-CU",
    image: "/prod-pngs/ghk.png",
    anchorX: 320,
    length: 145,
    width: 240,
    height: 390,
    phase: 2.1,
  },
  {
    name: "BPC",
    image: "/prod-pngs/bpc.png",
    anchorX: 490,
    length: 85,
    width: 205,
    height: 345,
    phase: 4.2,
  },
];

type VialState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dragging: boolean;
  targetX: number;
  targetY: number;
  pointerId: number | null;
};

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export default function Hero() {
  const stageRef = useRef<HTMLDivElement>(null);

  const vialRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const ropeRefs = useRef<(SVGPathElement | null)[]>([]);
  const highlightRefs = useRef<(SVGPathElement | null)[]>([]);

  useLayoutEffect(() => {
    const stage = stageRef.current;

    if (!stage) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const states: VialState[] = products.map((product) => ({
      x: product.anchorX,
      y: product.length + 8,
      vx: 0,
      vy: 0,
      dragging: false,
      targetX: product.anchorX,
      targetY: product.length + 8,
      pointerId: null,
    }));

    const entranceFinished = (index: number) =>
      reducedMotion || elapsed >= ENTRANCE_DURATION + index * ENTRANCE_STAGGER;

    let frame = 0;
    let previousTime = performance.now();
    let elapsed = 0;
    let accumulator = 0;

    const STEP = 1 / 120;

    let scaleX = stage.clientWidth / WIDTH;
    let scaleY = stage.clientHeight / HEIGHT;

    // Include the stage's viewport offset and the entire vial height.
    // This ensures even the bottom of the longest vial starts offscreen.
    const stageTop = Math.max(0, stage.getBoundingClientRect().top);
    const viewportOffset = (stageTop + 32) / Math.max(scaleY, 0.01);
    const entranceDrops = products.map(
      (product) => product.length + 8 + product.height + viewportOffset + 24
    );

    let waitingForImages = !reducedMotion;

    if (!reducedMotion) {
      states.forEach((state, index) => {
        state.y += entranceOffset(index, 0, entranceDrops[index]);
      });
    }

    const pointer = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      active: false,
      lastTime: 0,
    };

    /* ==========================================
       POINTER COORDINATES
    ========================================== */

    function getPointer(event: PointerEvent) {
      const rect = stage!.getBoundingClientRect();

      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    }

    /* ==========================================
       RENDER VIALS & ELASTIC ROPES
    ========================================== */

    function render(index: number) {
      const product = products[index];
      const state = states[index];

      const dx = state.x - product.anchorX;
      const dy = state.y - (product.length + 8);

      const angle = clamp(
        -Math.atan2(dx, Math.max(state.y, 1)) * (180 / Math.PI),
        -30,
        30
      );

      const vial = vialRefs.current[index];

      if (vial) {
        vial.style.transform = `
          translate3d(
            calc(-50% + ${dx * scaleX}px),
            ${dy * scaleY}px,
            0
          )
          rotate(${angle}deg)
        `;
      }

      /* Smooth curved elastic cord */

      const bend = clamp(state.vx * 0.07, -35, 35);

      const path =
        state.y <= 0
          ? `M ${product.anchorX} ${Math.min(-200, state.y)} L ${state.x} ${state.y}`
          : `M ${product.anchorX} -200
             L ${product.anchorX} -10
             C ${product.anchorX - bend} ${state.y * 0.28},
               ${state.x - dx * 0.15 - bend * 0.3} ${state.y * 0.75},
               ${state.x} ${state.y}`;

      ropeRefs.current[index]?.setAttribute("d", path);
      highlightRefs.current[index]?.setAttribute("d", path);
    }

    /* ==========================================
       SPRING PHYSICS
    ========================================== */

    function updatePhysics(dt: number) {
      elapsed += dt;

      // Gradually reduce mouse momentum.
      pointer.vx *= Math.exp(-8 * dt);
      pointer.vy *= Math.exp(-8 * dt);

      states.forEach((state, index) => {
        const product = products[index];

        if (!entranceFinished(index)) {
          state.x = product.anchorX;
          state.y =
            product.length +
            8 +
            entranceOffset(index, elapsed, entranceDrops[index]);
          state.vx = 0;
          state.vy = 0;
          return;
        }

        if (state.dragging) {
          // Responsive elastic dragging.
          state.vx += (state.targetX - state.x) * 220 * dt;
          state.vy += (state.targetY - state.y) * 220 * dt;

          const damping = Math.exp(-16 * dt);

          state.vx *= damping;
          state.vy *= damping;
        } else {
          const dx = state.x - product.anchorX;
          const dy = state.y;

          const distance = Math.max(1, Math.hypot(dx, dy));

          /* Elastic tension */

          const stretch = Math.max(0, distance - product.length);

          const tension = stretch * 85;

          const forceX = -(dx / distance) * tension;
          const forceY = -(dy / distance) * tension;

          /* Natural continuous swinging */

          const breeze =
            Math.sin(elapsed * 1.5 + product.phase) * 42 +
            Math.sin(elapsed * 0.8 + product.phase) * 18;

          const verticalBounce = Math.sin(elapsed * 2.2 + product.phase) * 24;

          state.vx += (forceX + breeze) * dt;

          state.vy += (forceY + 680 + verticalBounce) * dt;

          /* ==========================================
             MOUSE PROXIMITY INTERACTION
          ========================================== */

          if (pointer.active) {
            const centerX = state.x;
            const centerY = state.y + product.height * 0.42;

            const px = centerX - pointer.x;
            const py = centerY - pointer.y;

            const distanceFromMouse = Math.hypot(px, py);
            const radius = 135;

            if (distanceFromMouse < radius) {
              const influence = 1 - distanceFromMouse / radius;

              const strength = influence * influence;

              const direction = px === 0 ? 1 : Math.sign(px);

              // Gently push the vial away from the cursor.
              state.vx += direction * strength * 180 * dt;

              // Transfer mouse movement into vial momentum.
              state.vx += pointer.vx * strength * 4 * dt;

              state.vy += pointer.vy * strength * 2 * dt;
            }
          }

          /* Smooth natural damping */

          const damping = Math.exp(-2.3 * dt);

          state.vx *= damping;
          state.vy *= damping;
        }

        /* Integrate movement */

        state.x += state.vx * dt;
        state.y += state.vy * dt;

        /* Keep vials inside the stage */

        const minX = product.width * 0.4;
        const maxX = WIDTH - product.width * 0.4;

        const maxY = HEIGHT - product.height - 12;

        const nextX = clamp(state.x, minX, maxX);
        const nextY = clamp(state.y, 25, maxY);

        if (nextX !== state.x) state.vx *= -0.2;
        if (nextY !== state.y) state.vy *= -0.2;

        state.x = nextX;
        state.y = nextY;
      });
    }

    /* ==========================================
       STABLE ANIMATION LOOP
    ========================================== */

    function animate(now: number) {
      if (waitingForImages) {
        const imagesReady = vialRefs.current.every((vial) => {
          const image = vial?.querySelector("img");
          return !image || image.complete;
        });
        previousTime = now;
        if (!imagesReady) {
          frame = requestAnimationFrame(animate);
          return;
        }
        waitingForImages = false;
      }

      const delta = Math.min((now - previousTime) / 1000, 0.05);

      previousTime = now;
      accumulator += delta;

      // Fixed physics timestep for consistent spring motion.
      while (accumulator >= STEP) {
        updatePhysics(STEP);
        accumulator -= STEP;
      }

      // Render only once per browser frame.
      products.forEach((_, index) => render(index));
      if (entranceFinished(products.length - 1)) delete stage!.dataset.entering;

      frame = requestAnimationFrame(animate);
    }

    /* ==========================================
       NORMAL MOUSE INTERACTION
    ========================================== */

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;

      const position = getPointer(event);
      const now = performance.now();

      if (pointer.active) {
        const dt = Math.max((now - pointer.lastTime) / 1000, 0.008);

        const vx = clamp((position.x - pointer.x) / dt, -700, 700);

        const vy = clamp((position.y - pointer.y) / dt, -700, 700);

        // Smooth the mouse velocity.
        pointer.vx = pointer.vx * 0.65 + vx * 0.35;
        pointer.vy = pointer.vy * 0.65 + vy * 0.35;
      }

      pointer.x = position.x;
      pointer.y = position.y;
      pointer.lastTime = now;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    /* ==========================================
       GRAB, DRAG & RELEASE
    ========================================== */

    const cleanups = products.map((product, index) => {
      const vial = vialRefs.current[index];
      const state = states[index];

      if (!vial) return () => undefined;

      let offsetX = 0;
      let offsetY = 0;

      const down = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        if (
          !entranceFinished(index) ||
          reducedMotion ||
          event.button !== 0 ||
          state.dragging
        ) {
          return;
        }

        event.preventDefault();

        const position = getPointer(event);

        offsetX = position.x - state.x;
        offsetY = position.y - state.y;

        state.dragging = true;
        state.pointerId = event.pointerId;

        state.targetX = state.x;
        state.targetY = state.y;

        state.vx *= 0.3;
        state.vy *= 0.3;

        vial.setPointerCapture(event.pointerId);
        vial.dataset.dragging = "true";
      };

      const move = (event: PointerEvent) => {
        if (!state.dragging || state.pointerId !== event.pointerId) {
          return;
        }

        const position = getPointer(event);

        state.targetX = clamp(
          position.x - offsetX,
          product.width * 0.4,
          WIDTH - product.width * 0.4
        );

        state.targetY = clamp(
          position.y - offsetY,
          25,
          HEIGHT - product.height - 12
        );
      };

      const release = (event: PointerEvent) => {
        if (state.pointerId !== event.pointerId) return;

        state.dragging = false;
        state.pointerId = null;

        // Retain momentum for natural elastic recoil.
        state.vx = clamp(state.vx, -450, 450);
        state.vy = clamp(state.vy, -450, 450);

        delete vial.dataset.dragging;

        if (vial.hasPointerCapture(event.pointerId)) {
          vial.releasePointerCapture(event.pointerId);
        }
      };

      /* Keyboard support */

      const keydown = (event: KeyboardEvent) => {
        if (reducedMotion || !entranceFinished(index)) return;

        switch (event.key) {
          case "ArrowLeft":
            state.vx -= 150;
            break;

          case "ArrowRight":
            state.vx += 150;
            break;

          case "ArrowUp":
            state.vy -= 150;
            break;

          case "ArrowDown":
            state.vy += 150;
            break;

          case "Enter":
          case " ":
            state.vx += 100;
            state.vy -= 80;
            break;

          default:
            return;
        }

        event.preventDefault();
      };

      vial.addEventListener("pointerdown", down);
      vial.addEventListener("pointermove", move);
      vial.addEventListener("pointerup", release);
      vial.addEventListener("pointercancel", release);
      vial.addEventListener("lostpointercapture", release);
      vial.addEventListener("keydown", keydown);

      return () => {
        vial.removeEventListener("pointerdown", down);
        vial.removeEventListener("pointermove", move);
        vial.removeEventListener("pointerup", release);
        vial.removeEventListener("pointercancel", release);
        vial.removeEventListener("lostpointercapture", release);
        vial.removeEventListener("keydown", keydown);
      };
    });

    /* Responsive scaling */

    const resizeObserver = new ResizeObserver(() => {
      scaleX = stage.clientWidth / WIDTH;
      scaleY = stage.clientHeight / HEIGHT;

      products.forEach((_, index) => render(index));
    });

    resizeObserver.observe(stage);

    if (!reducedMotion) {
      stage.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });

      stage.addEventListener("pointerleave", handlePointerLeave);

      frame = requestAnimationFrame(animate);
    }

    products.forEach((_, index) => render(index));
    stage.dataset.ready = "true";
    if (!reducedMotion) stage.dataset.entering = "true";

    return () => {
      delete stage.dataset.ready;
      delete stage.dataset.entering;
      cancelAnimationFrame(frame);

      resizeObserver.disconnect();

      stage.removeEventListener("pointermove", handlePointerMove);

      stage.removeEventListener("pointerleave", handlePointerLeave);

      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return (
    <div className="relative w-full select-none">
      {/* Suspension Stage */}
      <div
        ref={stageRef}
        className="hero-suspension-stage relative isolate mx-auto aspect-[640/580] w-full"
      >
        {/* Soft Product Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.7),transparent_70%)]"
        />

        {/* Elastic Ropes */}
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="hero-elastic-ropes pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {products.map((product, index) => (
            <g key={product.name}>
              {/* Rope Body */}
              <path
                ref={(element) => {
                  ropeRefs.current[index] = element;
                }}
                d={`M ${product.anchorX} -200 L ${product.anchorX} ${
                  product.length + 8
                }`}
                fill="none"
                stroke="var(--color-primary-dark)"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Rope Highlight */}
              <path
                ref={(element) => {
                  highlightRefs.current[index] = element;
                }}
                d={`M ${product.anchorX} -200 L ${product.anchorX} ${
                  product.length + 8
                }`}
                fill="none"
                stroke="var(--color-primary-light)"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.85"
              />
            </g>
          ))}
        </svg>

        {/* Hanging Vials */}
        {products.map((product, index) => (
          <button
            key={product.name}
            ref={(element) => {
              vialRefs.current[index] = element;
            }}
            type="button"
            aria-label={`Move ${product.name} vial`}
            className={`hanging-vial absolute touch-pan-y border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${
              index === 1 ? "z-20" : "z-10"
            }`}
            style={{
              left: `${(product.anchorX / WIDTH) * 100}%`,
              top: `${((product.length + 8) / HEIGHT) * 100}%`,
              width: `${(product.width / WIDTH) * 100}%`,
              height: `${(product.height / HEIGHT) * 100}%`,
              transform: "translate3d(-50%, 0, 0)",
              transformOrigin: "50% 0%",
            }}
          >
            {/* Metallic Attachment */}
            <span
              aria-hidden="true"
              className="absolute -top-2 left-1/2 z-10 h-3.5 w-2.5 -translate-x-1/2 rounded-sm border border-secondary/25 bg-linear-to-r from-secondary/60 via-white to-secondary/60 shadow-sm"
            />

            {/* Product Image */}
            <Image
              src={product.image}
              alt=""
              fill
              priority
              draggable={false}
              sizes="(max-width: 640px) 38vw, 250px"
              className="pointer-events-none object-contain object-top drop-shadow-[0_14px_16px_rgba(0,70,90,0.12)]"
            />
          </button>
        ))}
      </div>

      <style jsx global>{`
        @media (prefers-reduced-motion: no-preference) {
          .hero-suspension-stage:not([data-ready]) .hanging-vial,
          .hero-suspension-stage:not([data-ready]) .hero-elastic-ropes {
            visibility: hidden;
          }
        }

        .hanging-vial {
          touch-action: pan-y;
          cursor: grab;
          will-change: transform;
          transition: none;
          backface-visibility: hidden;
          -webkit-user-drag: none;
          -webkit-tap-highlight-color: transparent;
        }

        .hanging-vial[data-dragging="true"] {
          cursor: grabbing;
          z-index: 30;
        }

        .hanging-vial:active {
          cursor: grabbing;
        }

        @media (prefers-reduced-motion: reduce) {
          .hanging-vial {
            cursor: default;
            touch-action: auto;
            will-change: auto;
          }
        }
        /* Mobile Rope Adjustment */

        @media (max-width: 1023px) {
          .hero-suspension-stage[data-entering] {
            clip-path: inset(0 -40px -40px -40px);
          }

          .hero-elastic-ropes {
            overflow: hidden;

            mask-image: linear-gradient(
              to bottom,
              transparent 0%,
              black 14%,
              black 100%
            );
          }

          .hero-suspension-stage {
            margin-top: 12px;
          }
        }
      `}</style>
    </div>
  );
}
