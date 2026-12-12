"use client";

import { type CSSProperties, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  Search,
  UserRound,
  FlaskConical,
  ChevronRight,
  ShoppingBasket,
} from "lucide-react";
import { Gift, ArrowRight, Sparkles } from "lucide-react";
import { Snowflake, Diamond } from "lucide-react";

import { useCart } from "@/context/CartContext";
import HeaderSearch from "./HeaderSearch";

const navLinks = [
  { name: "Shop", href: "/shop" },
  { name: "COA", href: "/coa" },
  { name: "Partner Program", href: "/partner-program" },
  { name: "Track Order", href: "/track-order" },
];

function AnnouncementBar() {
  const discounts = [
    { quantity: "Buy 2", discount: "5%" },
    { quantity: "Buy 3–4", discount: "10%" },
    { quantity: "Buy 5–9", discount: "15%" },
    { quantity: "Buy 10+", discount: "20%" },
  ];

  const particles = Array.from({ length: 32 }, (_, index) => ({
    id: index,
    type:
      index % 3 === 0 ? "diamond" : index % 2 === 0 ? "sparkle" : "snowflake",
    left: (index * 37.7) % 100,
    size: 7 + ((index * 7) % 15),
    duration: 5 + ((index * 3.7) % 8),
    delay: -((index * 1.3) % 12),
  }));

  function AnnouncementContent({ duplicate = false }) {
    return (
      <div
        aria-hidden={duplicate || undefined}
        className="flex shrink-0 items-center gap-6 whitespace-nowrap px-5 xl:gap-8"
      >
        {/* Main Offer */}
        <div className="flex shrink-0 items-center gap-2.5">
          <Gift
            size={23}
            strokeWidth={1.8}
            className="text-white drop-shadow-[0_1px_2px_rgba(0,40,55,0.35)]"
            aria-hidden="true"
          />

          <strong className="font-heading text-sm font-bold text-white [text-shadow:0_1px_2px_rgba(0,40,55,0.35)] xl:text-base">
            Unlock up to{" "}
            <span className="ml-0.5 inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-primary-dark shadow-[0_2px_10px_rgba(0,50,70,0.25)] [text-shadow:none]">
              20% OFF
            </span>
          </strong>
        </div>

        <span aria-hidden="true" className="h-6 w-px bg-white/35" />

        {/* Discount Tiers */}
        <div className="flex shrink-0 items-center gap-6 xl:gap-8">
          {discounts.map((item, index) => (
            <div
              key={item.quantity}
              className="flex shrink-0 items-center gap-2"
            >
              <span className="font-sans text-sm font-semibold text-white [text-shadow:0_1px_2px_rgba(0,40,55,0.35)]">
                {item.quantity}
              </span>

              <span aria-hidden="true" className="text-white/60">
                —
              </span>

              <strong className="rounded-full border border-white/40 bg-white/20 px-2 py-0.5 font-heading text-sm font-bold text-white xl:text-[15px]">
                {item.discount} OFF
              </strong>

              {index !== discounts.length - 1 && (
                <span
                  aria-hidden="true"
                  className="ml-4 h-4 w-px bg-white/30 xl:ml-6"
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-label="Volume discount promotion"
      className="relative isolate w-full overflow-hidden border-b border-primary-dark/40 bg-linear-to-br from-primary-dark via-[#0592b2] to-primary-dark py-3"
    >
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

      {/* Detailed Sparkles & Snowflakes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden"
      >
        {particles.map((particle) => (
          <span
            key={particle.id}
            className="announcement-particle absolute top-0 block opacity-0"
            style={{
              left: `${particle.left}%`,
              width: particle.size,
              height: particle.size,
              animationDuration: `${particle.duration}s`,
              animationDelay: `${particle.delay}s`,
              animationDirection: particle.id % 2 === 0 ? "normal" : "reverse",
            }}
          >
            {particle.type === "diamond" ? (
              /* Soft Diamond Sparkles */
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className={`size-full ${
                  particle.id % 2 === 0 ? "text-primary-light/70" : "text-white/80"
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
                  particle.id % 2 === 0 ? "text-primary-light/60" : "text-white/80"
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
                  particle.id % 2 === 0 ? "text-white/70" : "text-primary-light/50"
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

      {/* Desktop — Static Banner */}
      <div className="relative mx-auto hidden max-w-7xl items-center justify-center xl:flex">
        <AnnouncementContent />
      </div>

      {/* Mobile & Tablet — Scrolling Banner */}
      <div className="announcement-viewport relative overflow-hidden xl:hidden">
        <div className="announcement-banner-track flex w-max items-center">
          <AnnouncementContent />
          <AnnouncementContent duplicate />
        </div>
      </div>

      <style jsx global>{`
        .announcement-particle {
          animation-name: announcement-sparkle-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform, opacity;
        }

        @keyframes announcement-sparkle-fall {
          0% {
            transform: translate3d(-20px, -25px, 0) rotate(0deg);
            opacity: 0;
          }

          20% {
            opacity: 0.55;
          }

          50% {
            opacity: 0.75;
          }

          80% {
            opacity: 0.45;
          }

          100% {
            transform: translate3d(30px, 75px, 0) rotate(180deg);
            opacity: 0;
          }
        }

        .announcement-banner-track {
          animation: announcement-banner-scroll 26s linear infinite;
          will-change: transform;
        }

        @keyframes announcement-banner-scroll {
          from {
            transform: translate3d(0, 0, 0);
          }

          to {
            transform: translate3d(-50%, 0, 0);
          }
        }

        @media (hover: hover) {
          .announcement-viewport:hover .announcement-banner-track {
            animation-play-state: paused;
          }
        }

        .announcement-viewport:focus-within .announcement-banner-track {
          animation-play-state: paused;
        }

        @media (prefers-reduced-motion: reduce) {
          .announcement-particle {
            display: none;
          }

          .announcement-banner-track {
            animation: none;
            will-change: auto;
          }

          .announcement-viewport {
            overflow-x: auto;
          }

          .announcement-banner-track > [aria-hidden="true"] {
            display: none;
          }
        }
      `}</style>
    </aside>
  );
}

interface MobileSidebarProps {
  open: boolean;
  onClose: () => void;
  pathname: string;
}

function MobileSidebar({ open, onClose, pathname }: MobileSidebarProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-[100] lg:hidden ${
        open ? "visible" : "invisible delay-300"
      }`}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        id="mobile-navigation"
        aria-label="Mobile navigation"
        inert={!open}
        className={`absolute inset-y-0 right-0 flex w-[min(340px,90vw)] flex-col bg-white shadow-xl transition-transform duration-300 ease-in-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#EEE6EF] px-5 py-4">
          <Link href="/" onClick={onClose} aria-label="Spectrum home">
            <Image
              src="/assets-t/t2-logo.png"
              alt="T² Research Labs"
              width={160}
              height={55}
              className="h-10 w-auto object-contain"
            />
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="text-primary hover:bg-primary flex size-9 items-center justify-center rounded-full bg-[#E3F2FF] transition-colors hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <nav
          aria-label="Sidebar navigation"
          className="flex-1 overflow-y-auto px-4 py-5"
        >
          <p className="mb-3 px-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">
            Navigation
          </p>

          <div className="space-y-1">
            {navLinks.map((link) => {
              const active =
                pathname === link.href ||
                (link.href !== "/" && pathname.startsWith(`${link.href}/`));

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between rounded-xl px-4 py-3.5 font-sans text-sm font-semibold transition-colors ${
                    active
                      ? "text-white bg-secondary"
                      : "hover:text-primary text-[#514653]"
                  }`}
                >
                  {link.name}
                  <ChevronRight
                    size={17}
                    className={active ? "text-white" : "text-[#B6A7BA]"}
                  />
                </Link>
              );
            })}
          </div>

          <div className="mt-6 border-t border-[#EEE6EF] pt-5">
            <p className="mb-3 px-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">
              Account
            </p>

            <Link
              href="/account"
              onClick={onClose}
              className="hover:text-primary flex items-center gap-3 rounded-xl px-4 py-3.5 text-[14px] font-semibold text-[#514653] transition-colors hover:bg-[#FAF5FB]"
            >
              <UserRound size={19} />
              My Account
              <ChevronRight size={17} className="ml-auto text-[#B6A7BA]" />
            </Link>
          </div>
        </nav>

        <div className="border-t border-[#EEE6EF] px-5 py-4">
          <p className="flex items-center gap-2 text-xs text-muted">
            <FlaskConical size={15} className="text-primary" />
            For laboratory research use only
          </p>
        </div>
      </aside>
    </div>
  );
}

export default function Header() {
  const [hidden, setHidden] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { openCart, itemCount, hydrated } = useCart();

  const cartCount = hydrated ? itemCount : 0;

  useEffect(() => {
    let lastY = Math.max(0, window.scrollY);
    let frameId: number | null = null;

    function updateHeader() {
      const currentY = Math.max(0, window.scrollY);
      const difference = currentY - lastY;

      setScrolled(currentY > 80);

      if (currentY <= 80) {
        setHidden(false);
        lastY = currentY;
      } else if (Math.abs(difference) >= 10) {
        setHidden(difference > 0);
        lastY = currentY;
      }

      frameId = null;
    }

    function handleScroll() {
      if (frameId !== null) return;

      frameId = requestAnimationFrame(updateHeader);
    }

    updateHeader();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);

      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setHidden(false);
  }, [pathname]);

  const isHidden = hidden && !menuOpen && !searchOpen;

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--gallery-sticky-top",
      isHidden ? "24px" : "90px"
    );

    return () => {
      document.documentElement.style.removeProperty("--gallery-sticky-top");
    };
  }, [isHidden]);

  return (
    <>
      <AnnouncementBar />

      <header
        className={`smart-header sticky top-0 z-50 w-full border-b ${
          isHidden ? "smart-header-hidden" : ""
        } ${
          scrolled
            ? "border-white/40 bg-white/25 shadow-[0_10px_40px_rgba(7,59,104,0.10)] backdrop-blur-[24px] backdrop-saturate-150"
            : "border-[#E2EDF2] bg-white shadow-none backdrop-blur-none"
        }`}
      >
        <div
          className={`mx-auto grid max-w-[1360px] grid-cols-[1fr_auto] items-center gap-4 px-4 transition-[padding] duration-300 ease-in-out sm:px-6 lg:grid-cols-[1fr_auto_1fr] lg:px-10 ${scrolled ? "py-1" : "py-2"} `}
        >
          <Link
            href="/"
            aria-label="T² Research Labs home"
            className="flex shrink-0 items-center"
          >
            <Image
              src="/assets-t/t2-logo.png"
              alt="T² Research Labs"
              width={200}
              height={65}
              priority
              className="h-12 w-auto origin-left object-contain transition-[height] duration-300 ease-in-out sm:h-14"
            />
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center justify-center gap-7 lg:flex xl:gap-10"
          >
            {navLinks.map((link) => {
              const active = pathname === link.href;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`group text-md relative font-sans font-semibold whitespace-nowrap transition-colors duration-300 ${
                    active
                      ? "text-primary"
                      : "hover:text-primary text-[#514654]"
                  }`}
                >
                  {link.name}

                  <span
                    className={`bg-secondary absolute -bottom-2 left-0 h-[2px] rounded-full transition-all duration-300 ${
                      active ? "w-full" : "w-0 group-hover:w-full"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-end">
            <button
              type="button"
              data-header-search-trigger
              onClick={() => {
                setSearchOpen((current) => !current);
                setMenuOpen(false);
              }}
              aria-label={searchOpen ? "Close search" : "Open search"}
              aria-expanded={searchOpen}
              aria-controls="header-search"
              className="text-primary-dark relative flex h-10 w-10 items-center justify-center rounded-full sm:h-11 sm:w-11"
            >
              {searchOpen ? <X size={21} /> : <Search size={21} />}
            </button>

            <Link
              href="/account"
              aria-label="My account"
              className="text-primary-dark relative flex h-10 w-10 items-center justify-center rounded-full sm:h-11 sm:w-11"
            >
              <UserRound size={21} />
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open shopping cart, ${cartCount} items`}
              className="text-primary-dark relative flex h-10 w-10 items-center justify-center rounded-full sm:h-11 sm:w-11"
            >
              <ShoppingBasket size={21} strokeWidth={1.8} />

              {cartCount > 0 && (
                <span className="bg-secondary absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 font-sans text-[10px] font-bold text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(true);
                setSearchOpen(false);
              }}
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              className="text-primary-dark flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 hover:bg-[#E3F2FF] sm:h-11 sm:w-11 lg:hidden"
            >
              <Menu size={24} strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <HeaderSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      </header>

      <MobileSidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        pathname={pathname}
      />

      <style jsx global>{`
        @keyframes spectrum-announcement-scroll {
          from {
            transform: translate3d(0, 0, 0);
          }
          to {
            transform: translate3d(-50%, 0, 0);
          }
        }

        .announcement-track {
          animation: spectrum-announcement-scroll 45s linear infinite;
          will-change: transform;
        }

        @media (max-width: 640px) {
          .announcement-track {
            animation-duration: 35s;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .announcement-track {
            animation: none;
          }
        }
        .smart-header {
          transform: translate3d(0, 0, 0);

          transition:
            transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
            background-color 0.35s ease,
            backdrop-filter 0.35s ease,
            box-shadow 0.35s ease,
            border-color 0.35s ease;
        }

        .smart-header-hidden {
          transform: translate3d(0, -110%, 0);
          pointer-events: none;
        }

        .smart-header:has(:focus-visible) {
          transform: translate3d(0, 0, 0);
          pointer-events: auto;
        }

        @media (prefers-reduced-motion: reduce) {
          .smart-header {
            transition: none;
          }
        }
      `}</style>
    </>
  );
}
