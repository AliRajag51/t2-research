import Link from "next/link";

export default function PageHero({
  title,
  highlight,
  description,
  breadcrumb,
}: {
  title: string;
  highlight?: string;
  description?: string;
  breadcrumb?: string;
}) {
  return (
    <header className="relative isolate w-full overflow-hidden border-b border-primary/20 bg-linear-to-r from-[#008ba8] via-primary to-primary-light">
      {/* Premium Gradient Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20"
        style={{
          background: `
            radial-gradient(
              ellipse at 85% 0%,
              rgba(255,255,255,0.28),
              transparent 55%
            ),
            radial-gradient(
              ellipse at 65% 120%,
              rgba(255,255,255,0.15),
              transparent 60%
            ),
            linear-gradient(
              110deg,
              rgba(0,90,115,0.12),
              transparent 65%
            )
          `,
        }}
      />

      {/* Premium Refracted Glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-[55%]"
        style={{
          background: `
            repeating-linear-gradient(
              90deg,
              rgba(255,255,255,0.02) 0px,
              rgba(255,255,255,0.18) 3px,
              rgba(255,255,255,0.06) 15px,
              transparent 30px,
              rgba(0,127,156,0.06) 48px
            )
          `,
          maskImage: "linear-gradient(to right, transparent, black)",
        }}
      />

      {/* Page Content */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-0 lg:py-10">
        {/* Breadcrumb */}
        {breadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-2 font-sans text-xs font-medium text-white/85 sm:text-sm"
          >
            <Link
              href="/"
              className="transition-colors duration-300 hover:text-white"
            >
              Home
            </Link>

            <span aria-hidden="true" className="text-white/50">
              /
            </span>

            <span aria-current="page" className="font-semibold text-white">
              {breadcrumb}
            </span>
          </nav>
        )}

        {/* Page Heading */}
        <h1 className="max-w-[850px] font-heading text-[clamp(2rem,4vw,3.25rem)] font-bold leading-[1.1] tracking-[-0.04em] text-white">
          {title}{" "}
          {highlight && <span className="text-[#c9f8ff]">{highlight}</span>}
        </h1>

        {/* Description */}
        {description && (
          <p className="mt-3 max-w-xl font-sans text-sm leading-relaxed text-white/95 sm:text-base">
            {description}
          </p>
        )}
      </div>
    </header>
  );
}
