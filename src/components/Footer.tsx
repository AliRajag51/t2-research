"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ShieldAlert } from "lucide-react";

import { ArrowUp, ShieldCheck, FlaskConical, Truck } from "lucide-react";

const footerLinks = [
  {
    title: "Explore",
    links: [
      { label: "Shop All", href: "/shop" },
      { label: "COA", href: "/coa" },
      { label: "Partner Program", href: "/partner-program" },
      { label: "Track Order", href: "/track-order" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "FAQs", href: "/faqs" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms & Conditions", href: "/terms-and-conditions" },
      { label: "Shipping Policy", href: "/shipping-policy" },
      { label: "Refund and Returns", href: "/refund-returns" },
    ],
  },
];

function PaymentMethods() {
  const paymentClass =
    "flex h-10 w-[66px] items-center justify-center rounded-lg border border-border bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 sm:h-11 sm:w-[74px]";

  return (
    <ul
      aria-label="Accepted payment methods"
      className="flex flex-wrap items-center gap-2 sm:gap-3"
    >
      {/* American Express */}
      <li className={paymentClass} aria-label="American Express">
        <span className="flex h-7 w-12 flex-col items-center justify-center rounded-xs bg-[#006FCF] font-[Arial] text-[7px] leading-[1.1] font-extrabold tracking-tight text-white">
          AMERICAN
          <br />
          EXPRESS
        </span>
      </li>

      {/* Visa */}
      <li className={paymentClass} aria-label="Visa">
        <span className="font-[Arial] text-[22px] font-black tracking-[-1.5px] text-[#1434CB] italic">
          VISA
        </span>
      </li>

      {/* Mastercard */}
      <li className={paymentClass} aria-label="Mastercard">
        <span className="flex flex-col items-center gap-0.5">
          <span className="relative block h-5 w-[34px]">
            <span className="absolute top-0 left-0 size-5 rounded-full bg-[#EB001B]" />
            <span className="absolute top-0 right-0 size-5 rounded-full bg-[#F79E1B] mix-blend-multiply" />
          </span>

          <span className="font-[Arial] text-[7px] leading-none font-semibold text-[#252525]">
            mastercard
          </span>
        </span>
      </li>

      {/* Venmo */}
      <li className={paymentClass} aria-label="Venmo">
        <span className="flex items-center gap-0.5 font-[Arial] font-extrabold italic text-[#008CFF]">
          <span className="text-xl leading-none">V</span>
          <span className="text-[11px]">venmo</span>
        </span>
      </li>

      {/* Zelle */}
      <li className={paymentClass} aria-label="Zelle">
        <span className="font-[Arial] text-[23px] font-extrabold tracking-[-1.8px] text-[#6D1ED4]">
          Zelle
        </span>
      </li>
    </ul>
  );
}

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

export default function Footer() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");

  const handleSubscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const subscriberEmail = email.trim();

    if (!subscriberEmail) return;

    const recipient = process.env.NEXT_PUBLIC_NEWSLETTER_EMAIL;

    if (!recipient) {
      setNotice("Newsletter registration is currently unavailable.");
      return;
    }

    const subject = "T² Research Labs Newsletter Subscription";

    const body = `Please subscribe ${subscriberEmail} to T² Research Labs email updates.`;

    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setNotice("Send the prepared email to request your subscription.");
  };
  return (
    <footer className="w-full">
      <div className="relative isolate w-full overflow-hidden border-t border-white/10 bg-[#0e0e0e] text-white">
        {/* Molecular Background Decorations */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          {/* Top Left Molecule */}
          <Molecule className="absolute top-[-15px] left-[-35px] w-[250px] rotate-12 text-primary opacity-10 sm:w-[340px] lg:top-[-20px] lg:left-[-40px] lg:w-[430px] lg:opacity-15" />

          {/* Bottom Right Molecule */}
          <Molecule className="absolute right-[-25px] bottom-[-25px] w-[270px] rotate-[190deg] text-primary opacity-10 sm:right-[-35px] sm:bottom-[-35px] sm:w-[370px] lg:right-[-35px] lg:bottom-[-40px] lg:w-[460px] lg:opacity-15" />
        </div>

        {/* Footer Content — Always Above Molecules */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* =====================================
              BRAND INTRODUCTION
          ===================================== */}

          <header className="flex flex-col justify-between gap-6 border-b border-white/10 py-8 sm:py-10 lg:flex-row lg:items-center lg:gap-12">
            {/* Newsletter Content */}
            <div className="max-w-xl">
              <h2 className="font-heading text-[clamp(1.85rem,3.5vw,2.75rem)] font-semibold leading-[1.15] tracking-tight text-white">
                Stay Ahead of
                <br />
                <span className="bg-linear-to-r from-primary-light to-primary bg-clip-text text-transparent">
                  Scientific Discovery.
                </span>
              </h2>
            </div>

            {/* Newsletter Form */}
            <form onSubmit={handleSubscribe} className="w-full max-w-lg">
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1.5 pl-5 backdrop-blur-md transition-colors duration-300 focus-within:border-primary">
                <label htmlFor="footer-newsletter-email" className="sr-only">
                  Email address
                </label>

                <input
                  id="footer-newsletter-email"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter your email address"
                  className="min-w-0 flex-1 bg-transparent font-sans text-sm text-white outline-none placeholder:text-white sm:text-base"
                />

                <button
                  type="submit"
                  className="btn-primary shrink-0 max-sm:px-4! sm:px-7!"
                >
                  Subscribe
                  <ArrowUpRight
                    size={18}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {notice && (
                <p
                  role="status"
                  className="mt-2 pl-2 text-sm text-primary-light"
                >
                  {notice}
                </p>
              )}
            </form>
          </header>

          {/* =====================================
              BRAND & NAVIGATION
          ===================================== */}

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-9 sm:py-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-10">
            {/* Brand Column */}
            <div className="col-span-2 lg:col-span-1">
              <Link
                href="/"
                aria-label="T² Research Labs homepage"
                className="inline-flex items-center"
              >
                <Image
                  src="/assets-t/t2-logo.png"
                  alt="T² Research Labs"
                  width={280}
                  height={91}
                  className="h-18 w-auto object-contain sm:h-20 lg:h-24 brightness-0 invert"
                />
              </Link>

              <p className="mt-5 max-w-[290px] font-sans text-base leading-[1.8] text-white">
                Pursuing scientific discovery through research compounds,
                transparency, and a commitment to quality.
              </p>
            </div>

            {/* Navigation Columns */}
            {footerLinks.map((column) => (
              <nav
                key={column.title}
                aria-label={`${column.title} footer links`}
                className="min-w-0"
              >
                <h3 className="font-heading text-base font-bold tracking-[0.04em] text-white">
                  {column.title}
                </h3>

                <ul className="mt-5 flex flex-col gap-4">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="group relative inline-flex items-center gap-2 font-sans text-base font-medium text-white transition-colors duration-300 hover:text-primary-light"
                      >
                        <span className="relative">
                          {link.label ??
                            ("name" in link ? link.name : undefined)}

                          <span
                            aria-hidden="true"
                            className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-primary-light transition-transform duration-300 ease-out group-hover:scale-x-100"
                          />
                        </span>

                        <ArrowUpRight
                          size={15}
                          strokeWidth={1.7}
                          aria-hidden="true"
                          className="shrink-0 -translate-x-1 text-primary-light opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transform-none"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          {/* =====================================
              RESEARCH DISCLAIMER
          ===================================== */}

          <section
            aria-labelledby="footer-fda-title"
            className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] sm:p-5"
          >
            {/* Decorative Shield Overlay */}
            <ShieldAlert
              size={190}
              strokeWidth={0.7}
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -bottom-16 -z-10 rotate-12 text-primary/15"
            />

            <div className="flex items-start gap-3 sm:gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-primary-light shadow-sm">
                <ShieldAlert size={24} strokeWidth={1.6} aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <h3
                  id="footer-fda-title"
                  className="font-heading text-base font-semibold text-white"
                >
                  FDA Disclaimer
                </h3>

                <p className="mt-1.5 font-sans text-sm leading-[1.8] text-white">
                  These products and statements have not been evaluated or
                  approved by the United States Food and Drug Administration.
                  Products are intended exclusively for laboratory and in-vitro
                  research, not for human or animal consumption. They are not
                  intended to diagnose, treat, cure, mitigate, or prevent any
                  disease or health condition.
                </p>
              </div>
            </div>
          </section>

          {/* =====================================
              INFORMATION & BACK TO TOP
          ===================================== */}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] sm:px-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {[
                {
                  icon: FlaskConical,
                  label: "Research Focused",
                },
                {
                  icon: ShieldCheck,
                  label: "Quality Documentation",
                },
                {
                  icon: Truck,
                  label: "Nationwide Shipping",
                },
              ].map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="flex items-center gap-2 font-sans text-sm font-medium text-white"
                >
                  <Icon
                    size={19}
                    strokeWidth={1.6}
                    className="text-primary-light"
                    aria-hidden="true"
                  />

                  {label}
                </span>
              ))}
            </div>

            {/* Back to Top */}
            <a
              href="#top"
              className="group inline-flex items-center gap-3 font-sans text-sm font-semibold text-white transition-colors hover:text-white"
            >
              Back to Top
              <span className="flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white shadow-sm transition-colors duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-[#242424]">
                <ArrowUp
                  size={19}
                  strokeWidth={1.7}
                  className="transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5"
                />
              </span>
            </a>
          </div>

          {/* =====================================
              PAYMENT METHODS
          ===================================== */}

          <section
            aria-labelledby="footer-payment-title"
            className="flex flex-col justify-between gap-4 border-b border-white/10 py-6 sm:flex-row sm:items-center"
          >
            <div>
              <h3
                id="footer-payment-title"
                className="font-heading text-base font-semibold text-white"
              >
                Payment Methods
              </h3>

              <p className="mt-1 font-sans text-sm text-white">
                Available payment options are displayed at checkout.
              </p>
            </div>

            <PaymentMethods />
          </section>

          {/* =====================================
              COPYRIGHT
          ===================================== */}

          <div className="flex flex-col items-center justify-between gap-3 py-5 text-center sm:flex-row sm:text-left">
            <p className="font-sans text-sm text-white">
              © {new Date().getFullYear()} T² Research Labs. All rights
              reserved.
            </p>

            <p className="font-sans text-sm text-white">
              Products intended for laboratory research use only.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
