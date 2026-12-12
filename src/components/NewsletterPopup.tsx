"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Mail, X, ArrowUpRight, Check, Sparkles } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

const GATE_KEY = "ascend-researcher-verified-v1";
const POPUP_KEY = "t2-newsletter-dismissed";

const vials = [
  {
    image: "/prod-pngs/ghk.png",
    position: "left-[4%] top-[12%] z-10 -rotate-16",
    delay: "0s",
  },
  {
    image: "/prod-pngs/klow.png",
    position: "left-[29%] top-0 z-20 -rotate-3",
    delay: "-1.4s",
  },
  {
    image: "/prod-pngs/glow.png",
    position: "right-[3%] top-[14%] z-30 rotate-14",
    delay: "-2.8s",
  },
];

export default function NewsletterPopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [notice, setNotice] = useState("");

  const timerRef = useRef<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  /* Automatic Newsletter Popup */

  useEffect(() => {
    const schedulePopup = () => {
      if (timerRef.current !== null) return;

      try {
        if (sessionStorage.getItem(POPUP_KEY) === "true") return;
      } catch {}

      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setIsOpen(true);
      }, 3000);
    };

    try {
      if (localStorage.getItem(GATE_KEY) === "accepted") {
        schedulePopup();
      }
    } catch {}

    window.addEventListener("researcher-gate:accepted", schedulePopup);

    return () => {
      window.removeEventListener("researcher-gate:accepted", schedulePopup);

      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = null;
    };
  }, []);

  /* Close Popup */

  const closePopup = () => {
    setIsOpen(false);

    try {
      sessionStorage.setItem(POPUP_KEY, "true");
    } catch {}
  };

  /* Open Popup */

  const openPopup = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = null;

    setNotice("");
    setIsOpen(true);
  };

  /* Accessibility & Scroll Lock */

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;

    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePopup();
        return;
      }

      if (event.key !== "Tab") return;

      const elements = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]'
      );

      if (!elements?.length) return;

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;

      window.removeEventListener("keydown", handleKeyDown);

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      } else {
        triggerRef.current?.focus();
      }
    };
  }, [isOpen]);

  /* Newsletter Submission */

  const handleSubscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email.trim() || !agreed) return;

    const recipient = process.env.NEXT_PUBLIC_NEWSLETTER_EMAIL;

    if (!recipient) {
      setNotice("Newsletter registration is currently unavailable.");
      return;
    }

    const subject = "T² Research Labs - Newsletter Subscription";

    const body = `Email: ${email.trim()}\n\nI agree to receive research updates and offers from T² Research Labs.`;

    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setNotice("Send the prepared email to request your subscription.");
  };

  return (
    <>
      {/* ==========================================
          FLOATING NEWSLETTER BUTTON
      ========================================== */}

      <button
        ref={triggerRef}
        type="button"
        onClick={openPopup}
        aria-label="Open newsletter"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="group fixed bottom-5 left-5 z-50 flex size-13 items-center justify-center rounded-full border border-white/60 bg-linear-to-br from-primary-dark to-primary text-white shadow-[0_5px_20px_var(--color-primary)/20] transition-transform duration-300 hover:-translate-y-1 sm:bottom-7 sm:left-7 max-lg:[body:has([data-sticky-cart=visible])_&]:bottom-[calc(96px+env(safe-area-inset-bottom))]"
      >
        <Mail
          size={23}
          strokeWidth={1.7}
          aria-hidden="true"
          className="transition-transform duration-300 group-hover:-rotate-12"
        />

        <span
          aria-hidden="true"
          className="absolute top-0 right-0 size-3 rounded-full border-2 border-white bg-primary"
        >
          <span className="absolute inset-0 rounded-full bg-primary motion-safe:animate-ping" />
        </span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-secondary/30 p-3 backdrop-blur-md sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePopup();
            }
          }}
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="newsletter-heading"
            aria-describedby="newsletter-description"
            className="newsletter-popup relative my-auto max-h-[calc(100dvh-24px)] w-full max-w-[760px] overflow-y-auto rounded-3xl border border-white/80 bg-white shadow-[0_20px_80px_rgba(0,0,0,0.15)] md:max-h-[calc(100dvh-48px)]"
          >
            {/* Close Button */}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={closePopup}
              aria-label="Close newsletter"
              className="group absolute top-3 right-3 z-40 flex size-9 items-center justify-center rounded-full border border-primary/15 bg-white/80 text-secondary backdrop-blur-md transition-colors duration-300 hover:bg-primary hover:text-white sm:top-4 sm:right-4"
            >
              <X
                size={19}
                strokeWidth={1.7}
                className="transition-transform duration-300 group-hover:rotate-90"
              />
            </button>

            <div className="grid md:grid-cols-[0.8fr_1.2fr]">
              {/* Single product showcase */}
              <figure className="relative isolate flex min-h-[160px] items-center overflow-hidden bg-accent-light px-5 sm:px-8 md:min-h-[440px] md:flex-col md:items-start md:p-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_55%,white_0%,transparent_70%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[8%] top-1/2 -z-10 aspect-square w-[42%] -translate-y-1/2 rounded-full border border-primary/10 md:right-auto md:left-1/2 md:w-[85%] md:-translate-x-1/2"
                >
                  <div className="absolute inset-[12%] rounded-full border border-white" />
                </div>
                <Image
                  src="/assets-t/t2-logo.png"
                  alt="T² Research Labs"
                  width={200}
                  height={65}
                  className="relative z-10 h-10 w-auto max-w-[45%] object-contain object-left md:h-12 md:max-w-none"
                />
                <div className="pointer-events-none absolute inset-y-3 right-10 w-[43%] md:inset-x-8 md:top-[19%] md:bottom-[12%] md:w-auto">
                  <div className="newsletter-vial relative size-full">
                    <Image
                      src="/prod-pngs/ghk.png"
                      alt="T2 Research Labs GHK-CU research vial"
                      fill
                      sizes="(max-width: 767px) 130px, 260px"
                      className="object-contain drop-shadow-[0_18px_20px_rgba(0,70,90,0.13)]"
                    />
                  </div>
                </div>
                <figcaption className="mt-auto hidden w-full text-center text-xs font-medium tracking-[0.12em] text-primary-dark md:block">
                  Evidence. Integrity. Innovation.
                </figcaption>
              </figure>

              {/* Newsletter content */}
              <div className="relative flex flex-col justify-center bg-white px-5 py-6 sm:px-8 sm:py-8 md:px-10 md:py-10">
                <h2
                  id="newsletter-heading"
                  className="font-heading text-[clamp(1.85rem,4vw,2.65rem)] font-bold leading-[1.08] tracking-[-0.045em] text-secondary"
                >
                  Stay ahead of{" "}
                  <span className="block text-primary">what’s next.</span>
                </h2>
                <p
                  id="newsletter-description"
                  className="mt-3 max-w-sm font-sans text-sm leading-relaxed text-muted sm:text-base"
                >
                  New compounds, research updates and exclusive offers, straight
                  to your inbox.
                </p>

                {/* Newsletter Form */}

                <form onSubmit={handleSubscribe} className="mt-5">
                  {/* Email Address */}

                  <label
                    htmlFor="newsletter-email"
                    className="mb-2 block font-sans text-sm font-semibold text-secondary"
                  >
                    Email address
                  </label>

                  <div className="relative">
                    <Mail
                      size={19}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-primary-dark/70"
                    />

                    <input
                      id="newsletter-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="Enter your email"
                      className="h-13 w-full rounded-xl border border-primary/15 bg-white pr-4 pl-12 font-sans text-sm text-secondary outline-none transition-colors duration-300 placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </div>

                  {/* Consent */}

                  <div className="mt-4 flex items-start gap-3">
                    <label className="relative mt-0.5 flex shrink-0 cursor-pointer">
                      <input
                        id="newsletter-consent"
                        type="checkbox"
                        required
                        checked={agreed}
                        onChange={(event) => setAgreed(event.target.checked)}
                        aria-labelledby="newsletter-consent-text"
                        className="peer sr-only"
                      />

                      <span
                        aria-hidden="true"
                        className={`flex size-5 items-center justify-center rounded-md border transition-colors duration-300 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 ${
                          agreed
                            ? "border-primary-dark bg-primary-dark text-white"
                            : "border-primary/35 bg-white text-transparent"
                        }`}
                      >
                        <Check size={14} strokeWidth={2.5} />
                      </span>
                    </label>

                    <p
                      id="newsletter-consent-text"
                      className="font-sans text-xs leading-relaxed text-muted"
                    >
                      <label
                        htmlFor="newsletter-consent"
                        className="cursor-pointer"
                      >
                        I agree to receive email updates and offers. Unsubscribe
                        anytime.
                      </label>{" "}
                      <Link
                        href="/privacy-policy"
                        onClick={closePopup}
                        className="font-medium text-primary-dark underline underline-offset-2"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </p>
                  </div>

                  {/* Original Primary Button */}

                  <button
                    type="submit"
                    disabled={!agreed || !email.trim()}
                    className="btn-primary group mt-5 w-full disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Join the Newsletter
                    <ArrowUpRight
                      size={18}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5"
                    />
                  </button>

                  {notice && (
                    <p
                      role="status"
                      className="mt-3 rounded-xl border border-primary/15 bg-primary/5 p-3 text-sm leading-relaxed text-primary-dark"
                    >
                      {notice}
                    </p>
                  )}
                </form>

                {/* Bottom Dismiss Button */}

                <button
                  type="button"
                  onClick={closePopup}
                  className="mx-auto mt-4 font-sans text-sm font-medium text-muted underline-offset-4 transition-colors hover:text-secondary hover:underline"
                >
                  Maybe later
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      <style jsx>{`
        .newsletter-popup {
          animation: newsletterEntrance 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .newsletter-vial {
          animation: newsletterFloat 4.5s ease-in-out infinite;
          will-change: transform;
        }

        .newsletter-reflection {
          animation: newsletterReflection 7s ease-in-out infinite;
        }

        @keyframes newsletterEntrance {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.96);
          }

          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes newsletterFloat {
          0%,
          100% {
            transform: translateY(0) rotate(-1deg);
          }

          50% {
            transform: translateY(-10px) rotate(1deg);
          }
        }

        @keyframes newsletterReflection {
          0%,
          100% {
            transform: translateX(-80%) rotate(35deg);
            opacity: 0.3;
          }

          50% {
            transform: translateX(100%) rotate(35deg);
            opacity: 0.7;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .newsletter-popup,
          .newsletter-vial,
          .newsletter-reflection {
            animation: none;
          }
        }
      `}</style>
    </>
  );
}
