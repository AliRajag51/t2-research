"use client";

import { useEffect } from "react";

export default function ButtonHoverEffect() {
  useEffect(() => {
    const effects = new Map<
      HTMLElement,
      { layer: HTMLSpanElement; animation: Animation }
    >();

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const POINTS = 40;
    const FRAMES = 24;

    const angles = Array.from(
      { length: POINTS },
      (_, i) => (i / POINTS) * Math.PI * 2
    );

    const directions = angles.map((angle) => ({
      cos: Math.cos(angle),
      sin: Math.sin(angle),
    }));

    function handlePointer(e: PointerEvent, entering: boolean) {
      if (e.pointerType === "touch") return;
      if (!(e.target instanceof Element)) return;

      const btn = e.target.closest<HTMLElement>(".btn-primary");

      if (!btn || btn.matches(":disabled")) return;

      if (e.relatedTarget instanceof Node && btn.contains(e.relatedTarget)) {
        return;
      }

      const previous = effects.get(btn);

      if (!entering) {
        if (previous) {
          previous.animation.updatePlaybackRate(-2.15);
          previous.animation.play();
        }

        return;
      }

      if (previous && Number(previous.animation.currentTime) > 0) {
        previous.animation.updatePlaybackRate(1);
        previous.animation.play();
        return;
      }

      previous?.animation.cancel();
      previous?.layer.remove();

      const rect = btn.getBoundingClientRect();

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const radius =
        Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y)) *
        1.3;

      const layer = document.createElement("span");

      layer.className = "btn-liquid";
      layer.setAttribute("aria-hidden", "true");

      btn.prepend(layer);

      const phase = Math.random() * Math.PI * 2;
      const frequency = 3 + Math.floor(Math.random() * 4);
      const intensity = 0.2 + Math.random() * 0.15;

      function shape(progress: number) {
        const envelope = Math.sin(Math.PI * progress);

        const points = angles.map((angle, i) => {
          const wave =
            Math.sin(angle * frequency + phase + progress * 5) * intensity +
            Math.cos(angle * 3 - progress * 4 + phase) * 0.15 +
            Math.sin(angle * 7 + phase) * 0.08;

          const distance = radius * progress * (1 + wave * envelope);

          const px = x + directions[i].cos * distance;
          const py = y + directions[i].sin * distance;

          return `${px.toFixed(1)}px ${py.toFixed(1)}px`;
        });

        return `polygon(${points.join(",")})`;
      }

      const animation = layer.animate(
        Array.from({ length: FRAMES }, (_, i) => ({
          clipPath: shape(i / (FRAMES - 1)),
        })),
        {
          duration: reducedMotion.matches ? 1 : 850,
          easing: "cubic-bezier(0.45, 0.05, 0.25, 1)",
          fill: "both",
        }
      );

      effects.set(btn, { layer, animation });
    }

    const enter = (e: PointerEvent) => handlePointer(e, true);
    const leave = (e: PointerEvent) => handlePointer(e, false);

    document.addEventListener("pointerover", enter);
    document.addEventListener("pointerout", leave);

    return () => {
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("pointerout", leave);

      effects.forEach(({ layer, animation }) => {
        animation.cancel();
        layer.remove();
      });

      effects.clear();
    };
  }, []);

  return (
    <style jsx global>{`
      @layer components {
        .btn-primary {
          position: relative;
          isolation: isolate;
          display: inline-flex;
          height: 48px;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          gap: 8px;
          overflow: hidden;
          border-radius: 9999px;
          padding-inline: 28px;
          white-space: nowrap;

          font-family: var(--font-sans);
          font-size: 14px;
          font-weight: 600;

          border: none;
          color: white;

          background: linear-gradient(
            165deg,
            var(--color-primary-light),
            var(--color-primary) 60%,
            color-mix(in srgb, var(--color-primary) 90%, black)
          );

          box-shadow:
            inset 0 2px 5px rgb(255 255 255 / 30%),
            inset 0 -4px 10px rgb(0 0 0 / 8%),
            0 4px 12px rgb(0 0 0 / 6%);

          transition:
            color 0.4s ease,
            box-shadow 0.4s ease,
            transform 0.25s ease;
        }

        .btn-liquid {
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          background: var(--color-secondary);
          clip-path: inset(0 100% 0 0);
          will-change: clip-path;
        }

        @media (hover: hover) {
          .btn-primary:not(:disabled):hover {
            color: white;
            box-shadow: 0 5px 15px rgb(0 0 0 / 12%);
          }

          .btn-primary:not(:disabled):not(:has(.btn-liquid)):hover {
            background: var(--color-secondary);
          }
        }

        .btn-primary:not(:disabled):active {
          transform: scale(0.98);
        }

        .btn-primary:focus-visible {
          color: white;
          background: var(--color-secondary);
          outline: 2px solid var(--color-primary-dark);
          outline-offset: 4px;
        }

        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          box-shadow: none;
        }

        @media (min-width: 640px) {
          .btn-primary {
            height: 52px;
            padding-inline: 36px;
          }
        }

        @media (min-width: 1024px) {
          .btn-primary {
            font-size: 16px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .btn-primary {
            transition: none;
          }
        }
      }
    `}</style>
  );
}
