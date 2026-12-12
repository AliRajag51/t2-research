import Link from "next/link";
import {
  Plus,
  FlaskConical,
  PackageCheck,
  FileCheck2,
  Headphones,
  ArrowUpRight,
} from "lucide-react";

import PageHero from "@/components/PageHero";

export const metadata = {
  title: "Frequently Asked Questions",
  description:
    "Find answers about T² Research Labs products, shipping, orders, and laboratory documentation.",
};

const groups = [
  {
    id: "research",
    title: "Products & Research",
    icon: FlaskConical,
    items: [
      {
        question: "Who can purchase your products?",
        answer:
          "Our compounds are intended exclusively for qualified researchers conducting laboratory and in-vitro research.",
      },
      {
        question: "Are your products intended for personal use?",
        answer:
          "No. All products are strictly for research purposes and are not intended for human or veterinary consumption.",
      },
      {
        question: "How should I store my research compounds?",
        answer:
          "Storage requirements vary by compound. Refer to the relevant product documentation for specific storage conditions.",
      },
      {
        question: "Do you provide dosing instructions?",
        answer:
          "No. We do not provide dosing or administration guidance. Our support is limited to laboratory research applications.",
      },
    ],
  },
  {
    id: "orders",
    title: "Orders & Shipping",
    icon: PackageCheck,
    items: [
      {
        question: "Do you offer bulk discounts?",
        answer:
          "Available quantity discounts are displayed directly on each product page.",
      },
      {
        question: "How much does shipping cost?",
        answer:
          "Shipping charges are calculated at checkout based on your order and destination.",
      },
      {
        question: "Can I update my shopping cart?",
        answer:
          "Yes. You can adjust quantities or remove products before completing your purchase.",
      },
      {
        question: "How can I track my order?",
        answer:
          "Visit our Track Order page or use the tracking information provided with your shipment.",
      },
    ],
  },
  {
    id: "documentation",
    title: "Testing & Quality",
    icon: FileCheck2,
    items: [
      {
        question: "Where can I find laboratory reports?",
        answer:
          "Visit our COA library to explore available laboratory documentation. Sample reports are illustrative only and do not represent authenticated test results.",
      },
      {
        question: "What is a Certificate of Analysis?",
        answer:
          "A Certificate of Analysis documents analytical findings, which may include compound identity, purity, testing methods, and batch information.",
      },
      {
        question: "Can I request a specific batch report?",
        answer:
          "Contact our support team with the product name and batch number to inquire about available documentation.",
      },
    ],
  },
];

function FAQItem({
  question,
  answer,
  groupId,
}: {
  question: string;
  answer: string;
  groupId: string;
}) {
  return (
    <details
      name={`faq-${groupId}`}
      className="group overflow-hidden rounded-xl border border-border bg-white transition-colors duration-300 hover:border-primary/30 open:border-primary/30 open:bg-accent-light/50"
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 marker:content-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="font-sans text-[15px] font-semibold leading-snug text-secondary transition-colors duration-300 group-open:text-primary-dark sm:text-base">
          {question}
        </span>

        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/8 text-primary-dark transition-colors duration-300 group-open:bg-primary group-open:text-secondary">
          <Plus
            size={19}
            strokeWidth={1.7}
            aria-hidden="true"
            className="transition-transform duration-300 motion-safe:group-open:rotate-45"
          />
        </span>
      </summary>

      <div className="px-4 pb-5 sm:px-6 sm:pr-14">
        <p className="border-t border-primary/10 pt-4 font-sans text-sm leading-[1.85] text-muted sm:text-base">
          {answer}
        </p>
      </div>
    </details>
  );
}

export default function FAQsPage() {
  return (
    <main className="min-h-screen bg-white">
      <PageHero
        breadcrumb="FAQs"
        title="Your Questions."
        highlight="Answered."
        description="Helpful information about our products and services."
      />

      <section
        aria-label="Frequently asked questions"
        className="px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      >
        {/* Width = the row of topic pills, so every FAQ lines up with the
            left edge of the first pill and the right edge of the last. */}
        <div className="mx-auto w-fit max-w-5xl">
          {/* Topic Navigation */}
          <nav
            aria-label="FAQ topics"
            className="flex flex-wrap items-center justify-center gap-2.5 border-b border-border pb-6 sm:gap-3"
          >
            {groups.map(({ id, title, icon: Icon }) => (
              <a
                key={id}
                href={`#${id}`}
                className="group inline-flex items-center justify-center gap-2.5 rounded-full border border-primary/25 bg-accent-light px-5 py-3 font-sans text-sm font-semibold text-secondary transition-all duration-300 hover:border-primary hover:bg-primary-dark hover:text-white sm:px-6 sm:text-[15px]"
              >
                <Icon
                  size={19}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="shrink-0 text-primary-dark transition-colors duration-300 group-hover:text-white"
                />

                {title}
              </a>
            ))}
          </nav>

          {/* FAQ list takes the pill row's width without widening it */}
          <div className="w-0 min-w-full">
            {/* FAQ Categories */}
            <div className="mt-8 space-y-8 sm:space-y-10">
              {groups.map(({ id, title, icon: Icon, items }) => (
                <section
                  key={id}
                  id={id}
                  aria-labelledby={`${id}-heading`}
                  className="scroll-mt-24"
                >
                  {/* Category Heading */}
                  <header className="mb-4 flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-linear-to-br from-primary/15 to-primary/5 text-primary-dark">
                      <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
                    </span>

                    <h2
                      id={`${id}-heading`}
                      className="font-heading text-xl font-semibold tracking-tight text-secondary sm:text-2xl"
                    >
                      {title}
                    </h2>
                  </header>

                  {/* Questions */}
                  <div className="space-y-2.5">
                    {items.map((item) => (
                      <FAQItem
                        key={item.question}
                        groupId={id}
                        question={item.question}
                        answer={item.answer}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>

            {/* Support Banner */}
            <aside className="relative isolate mt-10 overflow-hidden rounded-2xl border border-primary/15 bg-linear-to-r from-primary/10 via-accent-light to-primary/20 p-5 sm:p-7">
              {/* Light Glass Pattern */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-1/2 bg-[repeating-linear-gradient(90deg,rgba(13,195,234,0.08)_0px,transparent_12px,rgba(255,255,255,0.4)_28px)] mask-[linear-gradient(to_right,transparent,black)]"
              />

              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-white text-primary-dark">
                    <Headphones
                      size={24}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  </span>

                  <div>
                    <h2 className="font-heading text-xl font-semibold tracking-tight text-secondary">
                      Need More Help?
                    </h2>

                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      Our team is here to assist you.
                    </p>
                  </div>
                </div>

                <Link
                  href="/contact"
                  className="btn-primary group self-start sm:self-auto"
                >
                  Contact Support
                  <ArrowUpRight
                    size={18}
                    strokeWidth={1.7}
                    aria-hidden="true"
                    className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                  />
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
