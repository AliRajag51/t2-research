import type { Metadata } from "next";
import { Raleway, Figtree } from "next/font/google";

import ButtonHoverEffect from "@/components/ButtonHoverEffect";
import CartShell from "@/components/cart/CartShell";
import { CatalogProvider } from "@/components/catalog/CatalogProvider";
import { getCatalog } from "@/server/catalog";
import FloatingCart from "@/components/FloatingCart";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import NewsletterPopup from "@/components/NewsletterPopup";
import ResearcherGate from "@/components/ResearcherGate";
import ScrollAnimations from "@/components/ScrollAnimations";

import "@/styles/globals.css";

/* ==========================================
   TYPOGRAPHY
========================================== */

const raleway = Raleway({
  subsets: ["latin"],
  variable: "--font-raleway",
  display: "swap",
});

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

/* ==========================================
   SITE METADATA
========================================== */

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://t2-research-bice.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: {
    default: "T² Research Labs | Premium Research Peptides",
    template: "%s | T² Research Labs",
  },

  description:
    "Explore research peptides at T² Research Labs. Driven by evidence, integrity, and innovation, our compounds are intended exclusively for laboratory research and scientific applications.",

  applicationName: "T² Research Labs",

  keywords: [
    "T² Research Labs",
    "T2 Research Labs",
    "Research Peptides",
    "Premium Research Peptides",
    "Laboratory Research",
    "Research Compounds",
    "Scientific Research",
    "Biotechnology",
  ],

  robots: {
    index: true,
    follow: true,
  },

  openGraph: {
    title: "T² Research Labs | Premium Research Peptides",

    description:
      "Evidence. Integrity. Innovation. Explore our collection of research peptides and laboratory compounds.",

    url: siteUrl,
    siteName: "T² Research Labs",
    locale: "en_US",
    type: "website",

    images: [
      {
        url: new URL("/assets-t/og-preview-v3.jpg", siteUrl).href,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "T² Research Labs — Premium Research Peptides",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",

    title: "T² Research Labs | Premium Research Peptides",

    description:
      "Evidence. Integrity. Innovation. Discover our research peptide collection.",

    images: [new URL("/assets-t/og-preview-v3.jpg", siteUrl).href],
  },
};

/* ==========================================
   ROOT LAYOUT
========================================== */

/* Public pages are static and refreshed at most hourly; a signed webhook from
   Elite Edge Commerce expires the `catalog` tag as soon as a product changes. */
export const revalidate = 3600;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const products = await getCatalog();

  return (
    <html lang="en" className={`${raleway.variable} ${figtree.variable}`}>
      <body className="antialiased">
        <CatalogProvider products={products}>
          <ResearcherGate>
            <CartShell>
              <NewsletterPopup />
              <FloatingCart />
              <Header />

              {children}

              <Footer />
              <ScrollAnimations />
            </CartShell>
          </ResearcherGate>
        </CatalogProvider>

        <ButtonHoverEffect />
      </body>
    </html>
  );
}
