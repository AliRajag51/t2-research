"use client";

import { useState, useId } from "react";
import Link from "next/link";
import { Plus, ArrowUpRight, MessageCircle } from "lucide-react";

const faqs = [
  {
    question: "What are T² Research Labs products intended for?",
    answer:
      "Our compounds are supplied exclusively for laboratory research and scientific analysis. They are not intended for human or animal consumption.",
  },
  {
    question: "Where can I find product testing information?",
    answer: (
      <>
        Explore our{" "}
        <Link
          href="/coa"
          className="font-semibold text-primary-dark underline underline-offset-4"
        >
          Certificates of Analysis
        </Link>{" "}
        for available laboratory testing information and batch-specific
        documentation.
      </>
    ),
  },
  {
    question: "How should I store my research peptides?",
    answer:
      "Storage requirements vary by compound. Always refer to the product documentation for appropriate temperature, handling, and storage conditions.",
  },
  {
    question: "How can I track my order?",
    answer: (
      <>
        Once your order has been dispatched, tracking information will be
        provided when available. You can also visit our{" "}
        <Link
          href="/track-order"
          className="font-semibold text-primary-dark underline underline-offset-4"
        >
          order tracking page
        </Link>{" "}
        for shipment updates.
      </>
    ),
  },
  {
    question: "What if there is an issue with my order?",
    answer: (
      <>
        If you receive an incorrect or damaged product, please{" "}
        <Link
          href="/contact"
          className="font-semibold text-primary-dark underline underline-offset-4"
        >
          contact our support team
        </Link>{" "}
        with your order details so we can review the issue and assist you.
      </>
    ),
  },
];

function FAQItem({
  faq,
  isOpen,
  onToggle,
}: {
  faq: (typeof faqs)[number];
  isOpen: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  const contentId = `${id}-content`;
  const buttonId = `${id}-button`;

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white shadow-[0_2px_3px_rgba(0,0,0,0.06)] transition-colors duration-300 ${
        isOpen ? "border-primary/40" : "border-border hover:border-primary/25"
      }`}
    >
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={onToggle}
          className="group flex w-full items-center justify-between gap-4 px-5 py-5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-6"
        >
          <span className="flex-1 font-heading text-base font-semibold leading-snug text-secondary sm:text-lg">
            {faq.question}
          </span>

          <Plus
            size={22}
            strokeWidth={1.7}
            aria-hidden="true"
            className={`shrink-0 transition-[transform,color] duration-500 ease-in-out motion-reduce:transition-none ${
              isOpen
                ? "rotate-45 text-primary-dark"
                : "rotate-0 text-secondary group-hover:text-primary-dark"
            }`}
          />
        </button>
      </h3>

      {/* Animated Answer */}
      <div
        id={contentId}
        role="region"
        aria-labelledby={buttonId}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-400 ease-in-out motion-reduce:transition-none ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <p className="px-5 pb-5 font-sans text-base leading-[1.8] text-muted sm:px-6 sm:pb-6">
            {faq.answer}
          </p>
        </div>
      </div>
    </article>
  );
}

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      id="faqs"
      aria-labelledby="faq-heading"
      className="relative w-full overflow-hidden px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header className="mx-auto mb-8 max-w-3xl text-center md:mb-10">
          <h2 id="faq-heading" data-aos="fade-up" className="section-heading">
            Frequently Asked <span className="text-primary">Questions.</span>
          </h2>

          <p
            data-aos="fade-up"
            data-aos-delay="100"
            className="mx-auto mt-4 max-w-xl font-sans text-md md:text-xl leading-relaxed text-muted"
          >
            Find helpful answers about our products, orders, and research
            policies.
          </p>
        </header>

        {/* FAQ Cards */}
        <div
          data-aos="fade-up"
          data-aos-delay="150"
          className="mx-auto flex max-w-3xl flex-col gap-4"
        >
          {faqs.map((faq, index) => (
            <FAQItem
              key={faq.question}
              faq={faq}
              isOpen={openIndex === index}
              onToggle={() =>
                setOpenIndex((current) => (current === index ? null : index))
              }
            />
          ))}
        </div>

        {/* Support */}
        <div
          data-aos="fade-up"
          className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-center font-sans text-base"
        >
          <p className="text-muted">Can't find what you're looking for?</p>

          <Link
            href="/contact"
            className="group inline-flex items-center gap-1.5 font-semibold text-primary-dark transition-colors hover:text-secondary"
          >
            Contact our team
            <ArrowUpRight
              size={18}
              strokeWidth={1.7}
              className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
