import Link from "next/link";

function Molecule() {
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
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 -right-24 w-[280px] -translate-y-1/2 text-primary opacity-15 sm:right-0 sm:w-[350px] sm:opacity-25 lg:right-[5%] lg:w-[460px] lg:opacity-40"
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

        {/* Extended Bonds */}
        <path d="M215 76V18M315 76V18M115 192V242" />
        <path d="M65 105 25 82M365 105 405 82M365 163 405 186" />

        {/* Double Bonds */}
        <path d="M78 109 115 88M153 112V156M78 159 115 181" />
        <path d="M278 109 315 88M353 112V156M278 159 315 181" />
      </g>

      {/* Molecular Nodes */}
      {atoms.map(([x, y], index) => (
        <g key={index}>
          <circle
            cx={x}
            cy={y}
            r={index % 3 === 0 ? 7 : 5}
            fill="white"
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

      {/* Terminal Atoms */}
      <g fill="currentColor">
        <circle cx="25" cy="82" r="3.5" />
        <circle cx="405" cy="82" r="3.5" />
        <circle cx="405" cy="186" r="3.5" />
      </g>

      {/* Atomic Halos */}
      <g fill="none" stroke="currentColor" strokeWidth="1" opacity="0.35">
        <circle cx="115" cy="76" r="14" />
        <circle cx="265" cy="105" r="14" />
        <circle cx="315" cy="192" r="12" />
      </g>
    </svg>
  );
}

export default function PageHero({
  title,
  highlight,
  description,
  breadcrumb,
  artwork,
  mobileArtwork,
}: {
  title: string;
  highlight?: string;
  description?: string;
  breadcrumb?: string;
  artwork?: string;
  mobileArtwork?: string;
}) {
  return (
    <header className="relative isolate w-full overflow-hidden border-b border-primary/15 bg-white">
      {/* Light Cyan Gradient Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-linear-to-r from-primary/5 via-primary/10 to-primary/25"
      />

      {/* Soft Cyan Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20"
        style={{
          background: `
            radial-gradient(
              ellipse at 0% 0%,
              color-mix(in srgb, var(--color-primary) 8%, transparent),
              transparent 50%
            ),
            radial-gradient(
              ellipse at 95% 50%,
              color-mix(in srgb, var(--color-primary) 18%, transparent),
              transparent 60%
            ),
            radial-gradient(
              ellipse at 50% 100%,
              rgba(255,255,255,0.65),
              transparent 65%
            )
          `,
        }}
      />

      {/* Subtle Cyan Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--color-primary)_8%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--color-primary)_8%,transparent)_1px,transparent_1px)] bg-size-[35px_35px] mask-[linear-gradient(to_right,transparent_20%,black)]"
      />

      {/* Artwork / Molecular Structure */}
      {artwork ? (
        <>
          <div
            aria-hidden="true"
            style={{ backgroundImage: `url(${artwork})` }}
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-[45%] bg-contain bg-right-bottom bg-no-repeat lg:block"
          />

          <div
            aria-hidden="true"
            style={{ backgroundImage: `url(${mobileArtwork ?? artwork})` }}
            className="pointer-events-none absolute inset-y-0 right-0 w-[44%] bg-contain bg-right-bottom bg-no-repeat lg:hidden"
          />
        </>
      ) : (
        <Molecule />
      )}

      {/* Page Content */}
      <div
        className={`relative z-10 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-0 lg:py-9 ${artwork ? "max-lg:pr-[44%] lg:[&_h1]:max-w-[68%] lg:[&_p]:max-w-[60%]" : ""}`}
      >
        {/* Breadcrumb */}
        {breadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex items-center gap-2 font-sans text-xs font-medium text-primary-dark/75 sm:text-sm"
          >
            <Link
              href="/"
              className="transition-colors duration-300 hover:text-primary-dark"
            >
              Home
            </Link>

            <span aria-hidden="true" className="text-primary/50">
              /
            </span>

            <span
              aria-current="page"
              className="font-semibold text-primary-dark"
            >
              {breadcrumb}
            </span>
          </nav>
        )}

        {/* Page Heading */}
        <h1 className="max-w-[850px] font-heading text-[clamp(2rem,4vw,3.25rem)] font-bold leading-[1.1] tracking-[-0.04em] text-text">
          {title}{" "}
          {highlight && <span className="text-primary">{highlight}</span>}
        </h1>

        {/* Description */}
        {description && (
          <p className="mt-3 max-w-xl font-sans text-sm leading-relaxed text-text/75 sm:text-base">
            {description}
          </p>
        )}
      </div>
    </header>
  );
}
