"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import {
  ArrowUpRight,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  FileCheck2,
  Headphones,
  CheckCircle2,
  Info,
  UserRound,
  Globe2,
  ArrowRight,
} from "lucide-react";

import CustomSelect from "@/components/CustomSelect";
import PageHero from "@/components/PageHero";

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
const contactLocation = process.env.NEXT_PUBLIC_CONTACT_LOCATION || "";
const whatsapp = process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || "";

const subjects = [
  "Product Information",
  "Order Assistance",
  "Certificate & Lab Reports",
  "Partnership Inquiry",
  "General Questions",
];

const inputClass =
  "h-13 w-full rounded-xl border border-border bg-surface/60 px-4 font-sans text-sm text-secondary outline-none transition-colors duration-300 placeholder:text-muted/70 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/10";

const labelClass =
  "mb-2.5 block font-sans text-sm font-semibold text-secondary";

/* ==========================================
   CONTACT METHOD
========================================== */

function ContactMethod({
  icon: Icon,
  title,
  description,
  href,
  external,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  href?: string;
  external?: boolean;
}) {
  const className =
    "group relative flex min-w-0 items-center gap-4 rounded-2xl border border-white/80 bg-white/55 p-4 backdrop-blur-sm transition-all duration-300 hover:border-primary/30 hover:bg-white/90 sm:p-5";

  const content = (
    <>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-linear-to-br from-white to-primary/10 text-primary-dark transition-transform duration-500 motion-safe:group-hover:-rotate-6">
        <Icon size={23} strokeWidth={1.6} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <h3 className="font-heading text-base font-semibold text-secondary">
          {title}
        </h3>

        <p className="mt-1 font-sans text-sm leading-relaxed text-muted wrap-break-word">
          {description}
        </p>
      </div>

      {href && (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-primary-dark transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
          <ArrowUpRight
            size={19}
            strokeWidth={1.7}
            aria-hidden="true"
            className="transition-transform duration-300 motion-safe:group-hover:rotate-12"
          />
        </span>
      )}
    </>
  );

  if (!href) {
    return <div className={className}>{content}</div>;
  }

  if (external || href.startsWith("mailto:")) {
    return (
      <a
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        className={className}
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

/* ==========================================
   CONTACT PAGE
========================================== */

export default function ContactPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: subjects[0],
    message: "",
  });

  const [notice, setNotice] = useState("");
  const [hasError, setHasError] = useState(false);
  const [sending, setSending] = useState(false);
  const [website, setWebsite] = useState("");

  const update = (event: { target: { name: string; value: string } }) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setNotice("");
    setHasError(false);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!event.currentTarget.reportValidity() || sending) return;

    setSending(true);
    setNotice("");
    setHasError(false);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, website }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !result?.ok) {
        throw new Error(
          result?.error ||
            "Your message could not be sent right now. Please try again shortly."
        );
      }

      setForm({ name: "", email: "", subject: subjects[0], message: "" });
      setNotice("Thank you. Your message has been sent and we will reply by email.");
    } catch (error) {
      setHasError(true);
      setNotice(
        error instanceof Error
          ? error.message
          : "Your message could not be sent right now. Please try again shortly."
      );
    } finally {
      setSending(false);
    }
  };

  const mapLocation = contactLocation || "Los Angeles, California, USA";

  return (
    <main className="min-h-screen bg-white">
      <PageHero
        breadcrumb="Contact"
        title="Let's"
        highlight="Connect."
        description="Your research questions, answered."
      />

      {/* ==========================================
          MAIN CONTACT SECTION
      ========================================== */}

      <section
        aria-labelledby="contact-form-heading"
        className="px-4 py-8 sm:px-6 md:py-12 lg:px-8 lg:py-16"
      >
        <div className="mx-auto grid max-w-7xl items-stretch gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
          {/* ==========================================
              LEFT — CONTACT FORM
          ========================================== */}

          <section
            data-aos="fade-up"
            className="min-w-0 rounded-3xl border border-border bg-white p-5 sm:p-8 lg:p-10"
          >
            <header className="mb-7 border-b border-border pb-6">
              <div className="flex items-center gap-4">
                <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl border border-primary/15 bg-linear-to-br from-primary/15 to-primary/5 text-primary-dark">
                  <MessageCircle
                    size={26}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </span>

                <div>
                  <h2
                    id="contact-form-heading"
                    className="font-heading text-2xl font-semibold tracking-tight text-secondary sm:text-3xl"
                  >
                    Send a Message.
                  </h2>

                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    Tell us how we can help.
                  </p>
                </div>
              </div>
            </header>

            <form onSubmit={submit} className="space-y-6">
              {/* Honeypot: hidden from people, filled in by bots. */}
              <input
                type="text"
                name="website"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              {/* Name & Email */}

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className={labelClass}>
                    Full Name
                    <span className="ml-1 text-primary">*</span>
                  </label>

                  <div className="relative">
                    <UserRound
                      size={18}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
                    />

                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      required
                      autoComplete="name"
                      value={form.name}
                      onChange={update}
                      placeholder="Your full name"
                      className={`${inputClass} pl-11`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-email" className={labelClass}>
                    Email Address
                    <span className="ml-1 text-primary">*</span>
                  </label>

                  <div className="relative">
                    <Mail
                      size={18}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
                    />

                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={form.email}
                      onChange={update}
                      placeholder="Your email address"
                      className={`${inputClass} pl-11`}
                    />
                  </div>
                </div>
              </div>

              {/* Subject */}

              <div>
                <label htmlFor="contact-subject" className={labelClass}>
                  Inquiry Topic
                </label>

                <CustomSelect
                  id="contact-subject"
                  value={form.subject}
                  onChange={(event) =>
                    update({
                      target: {
                        name: "subject",
                        value: event.target.value,
                      },
                    })
                  }
                  placeholder="Choose your subject"
                  className="w-full"
                  options={subjects.map((subject) => ({
                    value: subject,
                    label: subject,
                  }))}
                  triggerClassName="h-13! rounded-xl! border-border! bg-surface/60! font-medium! text-secondary!"
                />
              </div>

              {/* Message */}

              <div>
                <label htmlFor="contact-message" className={labelClass}>
                  Your Message
                  <span className="ml-1 text-primary">*</span>
                </label>

                <textarea
                  id="contact-message"
                  name="message"
                  required
                  minLength={10}
                  rows={6}
                  value={form.message}
                  onChange={update}
                  placeholder="How can our team assist you?"
                  className="min-h-[165px] w-full resize-y rounded-xl border border-border bg-surface/60 px-4 py-4 font-sans text-sm leading-relaxed text-secondary outline-none transition-colors duration-300 placeholder:text-muted/70 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/10"
                />
              </div>

              {/* Submit */}

              <div className="border-t border-border pt-6">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-[240px] text-xs leading-relaxed text-muted">
                    We reply by email, usually within one business day.
                  </p>

                  <button
                    type="submit"
                    disabled={sending}
                    className="btn-primary group w-full shrink-0 disabled:cursor-wait disabled:opacity-70 sm:w-auto"
                  >
                    {sending ? "Sending…" : "Send Message"}
                    <Send
                      size={18}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5"
                    />
                  </button>
                </div>

                {notice && (
                  <div
                    role="status"
                    className={`mt-4 flex items-start gap-2 rounded-xl border p-3.5 text-sm leading-relaxed ${
                      hasError
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-primary/15 bg-accent-light text-primary-dark"
                    }`}
                  >
                    {hasError ? (
                      <Info size={18} aria-hidden="true" className="shrink-0" />
                    ) : (
                      <CheckCircle2
                        size={18}
                        aria-hidden="true"
                        className="shrink-0"
                      />
                    )}

                    {notice}
                  </div>
                )}
              </div>
            </form>
          </section>

          {/* ==========================================
              RIGHT — PREMIUM SUPPORT PANEL
          ========================================== */}

          <aside
            data-aos="fade-up"
            data-aos-delay="100"
            aria-labelledby="contact-support-heading"
            className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl border border-primary/15 bg-linear-to-br from-primary/20 via-accent-light to-primary/30 p-5 sm:p-8 lg:p-9"
          >
            {/* Refracted Glass Pattern */}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-[repeating-linear-gradient(90deg,rgba(13,195,234,0.12)_0px,rgba(13,195,234,0.03)_6px,transparent_18px,rgba(255,255,255,0.45)_30px,rgba(255,255,255,0.15)_40px)] mask-[linear-gradient(to_bottom_right,transparent_10%,black_100%)]"
            />

            {/* Ambient Gradient */}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.75),transparent_65%)]"
            />

            {/* Decorative Support Icon */}

            <Headphones
              size={190}
              strokeWidth={0.65}
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 -right-9 -z-10 rotate-12 text-primary/15"
            />

            <header>
              <h2
                id="contact-support-heading"
                className="font-heading text-[clamp(1.8rem,3vw,2.5rem)] font-semibold leading-tight tracking-[-0.035em] text-secondary"
              >
                Here to
                <span className="block text-primary-dark">Support You.</span>
              </h2>

              <p className="mt-3 max-w-sm text-sm leading-relaxed text-secondary/70 sm:text-base">
                Connect with our team or find the information you need.
              </p>
            </header>

            {/* Support Channels */}

            <div className="mt-7 space-y-3">
              <ContactMethod
                icon={Mail}
                title="Email Support"
                description={contactEmail || "Email details coming soon."}
                href={contactEmail ? `mailto:${contactEmail}` : undefined}
              />

              <ContactMethod
                icon={Headphones}
                title="Order Assistance"
                description="Track your orders and shipments."
                href="/track-order"
              />

              <ContactMethod
                icon={FileCheck2}
                title="Lab Documentation"
                description="Explore our COA library."
                href="/coa"
              />

              {whatsapp && (
                <ContactMethod
                  icon={MessageCircle}
                  title="WhatsApp Support"
                  description="Connect with our support team."
                  href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
                  external
                />
              )}
            </div>

            {/* Bottom Support Information */}

            <div className="mt-auto pt-7">
              <div className="flex items-center gap-3 border-t border-primary/15 pt-6">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/60 text-primary-dark">
                  <Globe2 size={23} strokeWidth={1.6} aria-hidden="true" />
                </span>

                <div className="min-w-0">
                  <h3 className="font-heading text-sm font-semibold text-secondary">
                    {contactLocation ? "Our Location" : "Shipping Coverage"}
                  </h3>

                  <p className="mt-1 text-sm text-muted wrap-break-word">
                    {contactLocation || "United States"}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
