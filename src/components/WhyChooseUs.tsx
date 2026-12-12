"use client";

import Script from "next/script";

const features = [
  {
    number: "01",
    title: "≥99% Purity",
    description:
      "Verified purity through analytical testing and strict quality standards.",
    icon: "/icons/content.json",
  },
  {
    number: "02",
    title: "5X Quality Testing",
    description:
      "Five rounds of testing for every batch to maintain consistent quality.",
    icon: "/icons/network.json",
  },
  {
    number: "03",
    title: "24/7 Support",
    description:
      "Dedicated assistance with product inquiries and order-related questions.",
    icon: "/icons/support.json",
  },
  {
    number: "04",
    title: "US Lab Verified",
    description:
      "Independent laboratory testing with transparent batch-specific COAs.",
    icon: "/icons/verified.json",
  },
  {
    number: "05",
    title: "Secure Delivery",
    description:
      "Protective packaging with reliable delivery across the United States.",
    icon: "/icons/world.json",
  },
  {
    number: "06",
    title: "Same-Day Dispatch",
    description:
      "Prompt processing and dependable shipping for all eligible orders.",
    icon: "/icons/truck.json",
  },
];

function FeatureCard({
  feature,
  index,
}: {
  feature: (typeof features)[number];
  index: number;
}) {
  return (
    <div
      data-aos="fade-up"
      data-aos-delay={(index % 3) * 100}
      className="h-full min-w-0"
    >
      <article className="group relative isolate flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white p-4 shadow-[0_3px_12px_rgba(0,0,0,0.025)] transition-[transform,box-shadow,border-color] duration-500 ease-out hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] motion-reduce:transform-none sm:p-6 lg:p-7">
        {/* Soft Hover Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-br from-white via-white to-primary/10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        />

        {/* Animated Accent Line */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-linear-to-r from-primary-dark via-primary to-primary-light transition-transform duration-500 ease-out group-hover:scale-x-100 motion-reduce:transition-none"
        />

        {/* Animated Icon */}
        <div className="relative flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-accent-light shadow-[inset_0_1px_3px_rgba(255,255,255,0.8)] transition-colors duration-500 group-hover:bg-accent sm:size-16 sm:rounded-2xl">
          <lord-icon
            src={feature.icon}
            trigger="loop"
            delay="2500"
            colors="primary:#007f9c,secondary:#0dc3ea"
            aria-hidden="true"
            className="size-8 sm:size-11"
          />
        </div>

        {/* Content */}
        <div className="mt-4 flex flex-1 flex-col sm:mt-5">
          <h3 className="font-heading text-base font-semibold leading-snug text-secondary transition-colors duration-300 group-hover:text-primary-dark sm:text-xl">
            {feature.title}
          </h3>

          <p className="mt-2 font-sans text-sm leading-relaxed text-muted sm:text-[15px] sm:leading-[1.7]">
            {feature.description}
          </p>
        </div>
      </article>
    </div>
  );
}

export default function WhyChooseUs() {
  return (
    <section
      id="why"
      aria-labelledby="why-title"
      className="relative isolate overflow-hidden bg-linear-to-br from-accent-light via-white to-primary/10 px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      <Script
        src="https://cdn.lordicon.com/lordicon.js"
        strategy="lazyOnload"
      />

      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header className="mx-auto mb-8 max-w-3xl text-center sm:mb-10">
          <h2 id="why-title" data-aos="fade-up" className="section-heading">
            The T² <span className="text-primary">Difference.</span>
          </h2>

          <p
            data-aos="fade-up"
            data-aos-delay="100"
            className="mx-auto mt-3 max-w-2xl font-sans text-md leading-relaxed text-muted md:text-xl"
          >
            Committed to quality, transparency, and scientific discovery.
          </p>
        </header>

        {/* Feature Cards */}
        <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">
          {features.map((feature, index) => (
            <FeatureCard key={feature.number} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
