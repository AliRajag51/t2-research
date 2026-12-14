"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  FileCheck2,
  Gift,
  Handshake,
  Link2,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

const tiers = [
  {
    name: "Associate",
    rate: 10,
    minimum: 0,
    range: "Under $2,500 / month",
    perks: [
      "Personal referral link",
      "Approved brand assets",
      "Available COA access",
    ],
  },
  {
    name: "Partner",
    rate: 12.5,
    minimum: 2500,
    range: "$2,500–$9,999 / month",
    perks: [
      "All Associate benefits",
      "Audience discount code*",
      "Priority partner support",
    ],
  },
  {
    name: "Senior",
    rate: 15,
    minimum: 10000,
    range: "$10,000–$49,999 / month",
    perks: [
      "All Partner benefits",
      "Dedicated account contact",
      "Early product updates",
    ],
  },
  {
    name: "Laboratory",
    rate: 18,
    minimum: 50000,
    range: "$50,000+ / month",
    perks: [
      "All Senior benefits",
      "Co-branded materials*",
      "Custom volume discussions",
    ],
  },
];

const benefits = [
  {
    icon: Link2,
    title: "Personal Referral Link",
    description: "Connect your research network through your unique link.",
  },
  {
    icon: FileCheck2,
    title: "Research Documentation",
    description: "Access available batch-specific COAs and analytical reports.",
  },
  {
    icon: Gift,
    title: "Brand Resources",
    description:
      "Find approved imagery and materials to share with your audience.",
  },
  {
    icon: Handshake,
    title: "Dedicated Support",
    description:
      "Get help navigating the program and partnership requirements.",
  },
];

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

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

function EarningsCalculator() {
  const [referralSales, setReferralSales] = useState(5000);
  const activeTier =
    [...tiers].reverse().find((tier) => referralSales >= tier.minimum) ||
    tiers[0];
  const commission = (referralSales * activeTier.rate) / 100;
  const percentage = (referralSales / 50000) * 100;

  return (
    <section
      id="earnings"
      aria-labelledby="earnings-heading"
      data-aos="fade-up"
      className="relative w-full overflow-hidden rounded-[32px] border border-primary/15 bg-white p-6 sm:p-9"
    >
      <header className="flex items-center justify-between gap-4">
        <h2
          id="earnings-heading"
          className="font-heading text-lg font-bold text-secondary"
        >
          Your earning potential
        </h2>
        <TrendingUp
          size={24}
          strokeWidth={1.5}
          className="text-primary"
          aria-hidden="true"
        />
      </header>
      <div className="mt-8 flex flex-col items-center">
        <div className="relative aspect-[2/1] w-full max-w-[320px]">
          <svg
            viewBox="0 0 320 160"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d="M 16 150 A 144 144 0 0 1 304 150"
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="12"
              strokeLinecap="round"
              pathLength="100"
            />
            <path
              d="M 16 150 A 144 144 0 0 1 304 150"
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="12"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={`${percentage} 100`}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-x-0 bottom-1 text-center">
            <p className="text-xs text-muted">Estimated monthly earnings</p>
            <p
              aria-live="polite"
              className="mt-2 font-heading text-[clamp(1.9rem,4vw,3.2rem)] font-bold leading-none tracking-[-0.055em] text-secondary tabular-nums"
            >
              {formatCurrency(commission)}
            </p>
          </div>
        </div>
        <p className="mt-5 rounded-full bg-accent-light px-4 py-2 text-xs font-semibold text-primary-dark">
          {activeTier.name} · {activeTier.rate}% commission
        </p>
      </div>
      <div className="mt-8 border-t border-border pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="referral-sales"
            className="text-sm font-medium text-muted"
          >
            Monthly referral sales
          </label>
          <span className="font-heading text-xl font-bold text-secondary tabular-nums">
            {formatCurrency(referralSales)}
          </span>
        </div>
        <input
          id="referral-sales"
          type="range"
          min={0}
          max={50000}
          step={100}
          value={referralSales}
          onChange={(event) => setReferralSales(Number(event.target.value))}
          aria-valuetext={formatCurrency(referralSales)}
          className="mt-5 block w-full"
          style={{
            background: `linear-gradient(to right, var(--color-primary) ${percentage}%, var(--color-accent) ${percentage}%)`,
          }}
        />
        <div className="mt-3 flex justify-between text-xs text-muted">
          <span>$0</span>
          <span>$25,000</span>
          <span>$50,000</span>
        </div>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-muted">
        Illustrative estimates on qualifying sales, subject to program approval
        and terms.
      </p>
    </section>
  );
}

function PartnerHero() {
  return (
    <header className="px-4 py-12 sm:px-6 lg:px-8">
      <div className="relative isolate mx-auto grid max-w-7xl items-center gap-10 overflow-hidden rounded-[36px] bg-accent-light px-6 py-10 sm:px-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-14 lg:py-16">
     
        <Molecule className="absolute right-[-25px] bottom-[-25px] w-[270px] rotate-[190deg] text-primary opacity-20 sm:right-[-35px] sm:bottom-[-35px] sm:w-[370px] lg:right-[-35px] lg:bottom-[-40px] lg:w-[460px] lg:opacity-30" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-40 -z-10 size-[480px] rounded-full border-[60px] border-primary/5"
        />
        <div data-aos="fade-up">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.18em] text-primary-dark">
            T2 Research Labs / Partner Program
          </p>
          <h1 className="section-heading">
            Make connections.
            <br />
            <span className="text-primary">Create value.</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-[1.8] text-muted sm:text-base">
            Share T2 Research Labs with your research network and earn on
            qualifying referrals.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link href="/contact" className="btn-primary group">
              Become a Partner <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-10 flex max-w-md items-center gap-5 sm:gap-7">
            <div className="relative flex size-28 shrink-0 flex-col items-center justify-center rounded-full border border-primary/30 bg-white/70 sm:size-32">
              <svg
                viewBox="0 0 128 128"
                className="absolute inset-0 size-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="64"
                  cy="64"
                  r="59"
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="3"
                  strokeDasharray="285 371"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-[10px] uppercase tracking-wider text-muted">
                Up to
              </span>
              <strong className="font-heading text-4xl leading-none tracking-tighter text-primary-dark">
                18%
              </strong>
              <span className="mt-1 text-[10px] text-muted">Example rate</span>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <BarChart3
                  size={20}
                  strokeWidth={1.6}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />
                <p className="text-sm text-secondary">
                  <strong>4 partner levels</strong>
                  <span className="block text-xs text-muted">
                    Progress with qualifying sales.
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Link2
                  size={20}
                  strokeWidth={1.6}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />
                <p className="text-sm text-secondary">
                  <strong>Your own referral link</strong>
                  <span className="block text-xs text-muted">
                    One link for your network.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
        <EarningsCalculator />
      </div>
    </header>
  );
}

function CommissionTiers() {
  return (
    <section
      id="commission-tiers"
      aria-labelledby="commission-heading"
      className="scroll-mt-32 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl grid gap-8 lg:grid-cols-[0.65fr_1.35fr] lg:gap-14">
        <header
          data-aos="fade-up"
          className="lg:sticky lg:top-32 lg:self-start"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary-dark">
            Commission structure
          </p>
          <h2 id="commission-heading" className="section-heading">
            Progress at <span className="text-primary">your own pace.</span>
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted sm:text-base">
            Four levels of partnership. Greater qualifying sales unlock higher
            illustrative commission rates and additional resources.
          </p>
          <Link href="/contact" className="btn-primary mt-6">
            Become a Partner <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </header>
        <div>
          <div className="relative space-y-3 pl-4 sm:pl-8">
            <div
              aria-hidden="true"
              className="absolute bottom-8 left-0 top-8 w-px bg-primary/25 sm:left-2"
            />
            {tiers.map((tier, index) => (
              <article
                key={tier.name}
                data-aos="fade-up"
                data-aos-delay={index * 70}
                className={`group relative rounded-[24px] border p-5 sm:p-6 ${index === 3 ? "border-primary/30 bg-accent-light" : "border-border bg-white hover:border-primary/30"}`}
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[21px] top-8 size-2.5 rounded-full border-2 border-white bg-primary ring-2 ring-primary/25 sm:-left-[29px]"
                />
                <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto]">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                      Level 0{index + 1}
                    </p>
                    <h3 className="mt-1 font-heading text-xl font-bold text-secondary">
                      {tier.name}
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      {tier.range} in qualifying sales
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-heading text-4xl font-bold leading-none tracking-tighter text-primary-dark">
                      {tier.rate}
                      <span className="text-xl">%</span>
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      Example commission
                    </p>
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-4 h-1 overflow-hidden rounded-full bg-primary/10"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(tier.rate / 18) * 100}%` }}
                  />
                </div>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                  {tier.perks.map((perk) => (
                    <li
                      key={perk}
                      className="flex items-start gap-1.5 text-xs leading-relaxed text-secondary/90"
                    >
                      <Check
                        size={14}
                        strokeWidth={1.8}
                        className="mt-0.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      {perk}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <ShieldCheck
              size={17}
              className="mt-0.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            Rates and benefits are illustrative. Final eligibility, commission
            terms, discount codes and resources are subject to the approved
            partner agreement.
          </p>
        </div>
      </div>
    </section>
  );
}

function BenefitArt({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 240 110"
      fill="none"
      className="h-28 w-full text-primary"
      aria-hidden="true"
    >
      {index === 0 ? (
        <>
          <path
            d="M20 91H220M20 60H220M20 29H220"
            stroke="currentColor"
            strokeOpacity=".12"
            strokeDasharray="4 5"
          />
          {[28, 42, 35, 62, 54, 79, 90].map((h, i) => (
            <rect
              key={i}
              x={26 + i * 28}
              y={98 - h}
              width="17"
              height={h}
              rx="4"
              fill="currentColor"
              opacity={0.18 + i * 0.1}
            />
          ))}
        </>
      ) : index === 1 ? (
        <>
          <rect
            x="40"
            y="34"
            width="100"
            height="44"
            rx="22"
            stroke="currentColor"
            strokeWidth="7"
            opacity=".3"
            transform="rotate(-15 90 56)"
          />
          <rect
            x="100"
            y="34"
            width="100"
            height="44"
            rx="22"
            stroke="currentColor"
            strokeWidth="7"
            transform="rotate(-15 150 56)"
          />
        </>
      ) : index === 2 ? (
        <>
          <rect
            x="79"
            y="15"
            width="91"
            height="83"
            rx="9"
            fill="currentColor"
            opacity=".12"
          />
          <rect
            x="67"
            y="8"
            width="91"
            height="83"
            rx="9"
            fill="white"
            stroke="currentColor"
            strokeOpacity=".5"
          />
          <path
            d="M82 29H140M82 42H132M82 55H116"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".45"
          />
          <circle cx="139" cy="70" r="15" fill="currentColor" />
          <path
            d="m132 70 5 5 9-10"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      ) : index === 3 ? (
        <>
          <rect
            x="48"
            y="24"
            width="85"
            height="62"
            rx="8"
            fill="currentColor"
            opacity=".16"
            transform="rotate(-12 90 55)"
          />
          <rect
            x="105"
            y="17"
            width="85"
            height="70"
            rx="8"
            fill="white"
            stroke="currentColor"
            strokeOpacity=".6"
            transform="rotate(9 147 52)"
          />
          <circle cx="151" cy="38" r="8" fill="currentColor" opacity=".6" />
          <path
            d="m115 73 23-23 16 13 12-8 15 22"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </>
      ) : index === 4 ? (
        <>
          <rect
            x="37"
            y="20"
            width="114"
            height="48"
            rx="15"
            fill="currentColor"
            opacity=".15"
          />
          <path d="m55 66 0 12 16-12" fill="currentColor" opacity=".15" />
          <rect
            x="93"
            y="47"
            width="111"
            height="43"
            rx="15"
            fill="white"
            stroke="currentColor"
            strokeOpacity=".6"
          />
          {[115, 132, 149].map((x) => (
            <circle key={x} cx={x} cy="69" r="3" fill="currentColor" />
          ))}
        </>
      ) : (
        <>
          <circle
            cx="120"
            cy="55"
            r="48"
            stroke="currentColor"
            strokeOpacity=".15"
          />
          <circle
            cx="120"
            cy="55"
            r="38"
            stroke="currentColor"
            strokeOpacity=".3"
            strokeDasharray="3 5"
          />
          <path
            d="M120 24 148 35V56C148 74 132 85 120 91 108 85 92 74 92 56V35Z"
            fill="currentColor"
            opacity=".15"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="m107 56 9 9 17-19"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

function PartnerBenefits() {
  return (
    <section
      aria-labelledby="benefits-heading"
      className="px-4 py-12 sm:px-6 lg:px-8 md:py-16"
    >
      <div className="mx-auto max-w-7xl">
        <header
          data-aos="fade-up"
          className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between"
        >
          <h2 id="benefits-heading" className="section-heading">
            Built around <span className="text-primary">your success.</span>
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-muted sm:text-base">
            The tools and support behind responsible research partnerships.
          </p>
        </header>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-fr">
          {benefits.map(({ icon: Icon, title, description }, index) => (
            <article
              key={title}
              data-aos="fade-up"
              data-aos-delay={(index % 3) * 80}
              className="group relative flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-primary/10 bg-white p-6 transition-colors hover:border-primary/30 sm:p-7"
            >
              <div className="my-2 flex flex-1 items-center rounded-2xl bg-accent-light/60 px-2 transition-transform duration-500 motion-safe:group-hover:scale-[1.03]">
                <BenefitArt index={index + 1} />
              </div>
              <h3 className="font-heading text-lg font-bold tracking-tight text-secondary">
                {title}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function PartnerProgramPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-white">
      <PartnerHero />
      <CommissionTiers />
      <PartnerBenefits />
    </main>
  );
}
