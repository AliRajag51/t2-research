"use client";

import {
  ShoppingCart,
  CircleCheck,
  PackageCheck,
  Truck,
  MapPin,
} from "lucide-react";

const steps = [
  {
    title: "Place Your Order",
    description: "Choose your compounds and complete checkout.",
    icon: ShoppingCart,
  },
  {
    title: "Order Confirmed",
    description: "Your order is reviewed and prepared for processing.",
    icon: CircleCheck,
  },
  {
    title: "Secure Packaging",
    description: "Each product is carefully packed for safe transit.",
    icon: PackageCheck,
  },
  {
    title: "Ready to Ship",
    description: "Your package is handed to the delivery carrier.",
    icon: Truck,
  },
  {
    title: "Track & Receive",
    description: "Follow your shipment with available tracking details.",
    icon: MapPin,
  },
];

export default function HowItWork() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative isolate overflow-hidden px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <header className="mx-auto mb-10 max-w-3xl text-center">
          <h2
            id="how-it-works-heading"
            data-aos="fade-up"
            className="section-heading"
          >
            Your Order, <span className="text-primary">Simplified.</span>
          </h2>

          <p
            data-aos="fade-up"
            data-aos-delay="100"
            className="mx-auto mt-4 max-w-xl font-sans text-md leading-relaxed text-muted md:text-xl"
          >
            Five simple steps from selection to delivery.
          </p>
        </header>

        {/* Process Cards */}
        <ol className="grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-5">
          {steps.map(({ title, description, icon: Icon }, index) => (
            <li
              key={title}
              data-aos="fade-up"
              data-aos-delay={index * 70}
              className="h-full min-w-0 last:col-span-2 lg:last:col-span-1"
            >
              <article className="journey-card group relative isolate flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border p-4 sm:p-5">
                {/* Lucide Icon */}
                <div className="journey-icon relative flex size-[72px] shrink-0 items-center justify-center rounded-2xl border border-[#bcebf3] bg-white/90">
                  <Icon
                    size={34}
                    strokeWidth={1.5}
                    className="text-primary-dark"
                    aria-hidden="true"
                  />
                </div>

                {/* Card Content */}
                <div className="relative mt-5 flex flex-1 flex-col">
                  <h3 className="font-heading text-base leading-snug font-semibold text-secondary sm:text-lg">
                    {title}
                  </h3>

                  <p className="mt-2 font-sans text-sm leading-relaxed text-muted sm:text-[15px]">
                    {description}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>

      <style jsx global>{`
        .journey-card {
          background: linear-gradient(
            135deg,
            #f2fafc 0%,
            #ffffff 40%,
            #eaf9fc 75%,
            #d9f4fa 100%
          );

          border: 1px solid #9edeea;

          box-shadow:
            inset 0 1px 3px rgb(255 255 255 / 90%),
            0 4px 16px rgb(0 127 156 / 5%);

          transition:
            border-color 0.5s ease,
            box-shadow 0.5s ease;
        }

        .journey-card::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -2;
          pointer-events: none;

          background: linear-gradient(
            135deg,
            #ffffff 0%,
            #e5f8fc 50%,
            #c5edf5 100%
          );

          opacity: 0;
          transition: opacity 0.65s ease-in-out;
        }

        .journey-icon {
          box-shadow:
            inset 0 1px 3px rgb(255 255 255 / 90%),
            0 4px 14px rgb(0 127 156 / 6%);

          transition:
            transform 0.65s cubic-bezier(0.25, 0.46, 0.45, 0.94),
            border-color 0.5s ease;
        }

        @media (hover: hover) {
          .journey-card:hover {
            border-color: #39bfd8;

            box-shadow:
              inset 0 1px 3px rgb(255 255 255 / 90%),
              0 8px 24px rgb(0 127 156 / 10%);
          }

          .journey-card:hover::before {
            opacity: 1;
          }

          .journey-card:hover .journey-icon {
            border-color: #80d4e5;
            transform: translate3d(0, -4px, 0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .journey-card,
          .journey-card::before,
          .journey-icon {
            transition: none;
          }

          .journey-card:hover .journey-icon {
            transform: none;
          }
        }
      `}</style>
    </section>
  );
}
