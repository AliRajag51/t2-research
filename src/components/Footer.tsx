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

export default function Footer() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubscribe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const subscriberEmail = email.trim();

    if (!subscriberEmail || sending) return;

    setSending(true);
    setNotice("");

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: subscriberEmail, consent: true }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !result?.ok) {
        setNotice(
          result?.error ||
            "Subscription is unavailable right now. Please try again shortly."
        );
        return;
      }

      setEmail("");
      setNotice("Thank you for subscribing. You're on the list.");
    } catch {
      setNotice("Subscription is unavailable right now. Please try again shortly.");
    } finally {
      setSending(false);
    }
  };
  return (
    <footer className="w-full">
      <div className="relative isolate w-full overflow-hidden border-t border-white/10 bg-[#0e0e0e] text-white">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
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
                  disabled={sending}
                  className="btn-primary shrink-0 disabled:cursor-wait disabled:opacity-70 max-sm:px-4! sm:px-7!"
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
