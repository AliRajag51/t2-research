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
      <article className="group relative isolate flex h-full flex-col overflow-hidden rounded-[22px] rounded-tr-[6px] border border-primary/15 bg-linear-to-br from-white via-white to-accent-light p-4 pl-5 shadow-[0_10px_30px_-18px_rgba(0,127,156,0.35)] transition-[transform,box-shadow,border-color] duration-500 ease-out hover:-translate-y-1 hover:border-primary/45 hover:shadow-[0_22px_44px_-20px_rgba(0,127,156,0.45)] motion-reduce:transform-none sm:p-6 sm:pl-7 lg:p-7 lg:pl-8">
        {/* Cyan side bar — grows to full height on hover */}
        <span
          aria-hidden="true"
          className="absolute top-5 bottom-5 left-0 w-1 rounded-r-full bg-linear-to-b from-primary-light via-primary to-primary-dark transition-[top,bottom] duration-500 ease-out group-hover:top-0 group-hover:bottom-0 motion-reduce:transition-none"
        />

        {/* Faint lab dot pattern, top-right corner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 -right-2 -z-10 size-32 bg-[radial-gradient(rgba(0,127,156,0.18)_1px,transparent_1.5px)] bg-size-[12px_12px] mask-[radial-gradient(circle_at_top_right,black,transparent_70%)]"
        />

        {/* Big outlined number */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-3 font-heading text-4xl font-extrabold leading-none tracking-tight text-transparent [-webkit-text-stroke:1px_rgba(0,127,156,0.22)] transition-colors duration-500 group-hover:text-primary/10 sm:top-4 sm:right-5 sm:text-6xl"
        >
          {feature.number}
        </span>

        {/* Animated Icon — round badge with soft cyan glow */}
        <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_0_0_5px_rgba(13,195,234,0.08),0_8px_18px_-8px_rgba(13,195,234,0.6)] ring-1 ring-primary/25 transition-shadow duration-500 group-hover:shadow-[0_0_0_7px_rgba(13,195,234,0.14),0_10px_22px_-8px_rgba(13,195,234,0.7)] sm:size-16">
          <lord-icon
            src={feature.icon}
            trigger="loop"
            delay="2500"
            colors="primary:#007f9c,secondary:#0dc3ea"
            aria-hidden="true"
            className="size-7 sm:size-10"
          />
        </div>

        {/* Content */}
        <div className="mt-4 flex flex-1 flex-col sm:mt-6">
          <h3 className="font-heading text-base font-bold leading-snug tracking-tight text-secondary transition-colors duration-300 group-hover:text-primary-dark sm:text-xl">
            {feature.title}
          </h3>

          <span
            aria-hidden="true"
            className="mt-2 block h-0.5 w-8 rounded-full bg-primary/60 transition-[width] duration-500 group-hover:w-14 motion-reduce:transition-none"
          />

          <p className="mt-3 font-sans text-sm leading-relaxed text-muted sm:text-[15px] sm:leading-[1.7]">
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
