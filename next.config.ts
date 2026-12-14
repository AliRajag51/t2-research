/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation.
 * This is especially useful for Docker builds.
 */
import "./src/env";

import type { NextConfig } from "next";

/** WordPress/WooCommerce backend (naked domain on Hostinger). */
const WORDPRESS_URL = "https://t2researchlabs.com";

/** Product images come from the WooCommerce media library (same host only). */
function wordPressImagePatterns(): NonNullable<NextConfig["images"]>["remotePatterns"] {
  const raw = process.env.WOOCOMMERCE_URL;
  if (!raw) return [];
  try {
    const url = new URL(raw);
    return [
      {
        protocol: url.protocol === "http:" ? "http" : "https",
        hostname: url.hostname,
        port: url.port,
        pathname: "/wp-content/uploads/**",
      },
    ];
  } catch {
    return [];
  }
}

const config: NextConfig = {
  images: {
    remotePatterns: wordPressImagePatterns(),
  },
  async redirects() {
    return [
      // WordPress admin lives on the naked domain (Hostinger); www is the
      // Next.js storefront. Send admin/login URLs typed on www to WordPress.
      // Temporary (307) so browsers don't cache them permanently.
      {
        source: "/wp-admin",
        destination: `${WORDPRESS_URL}/wp-admin`,
        permanent: false,
      },
      {
        source: "/wp-admin/:path*",
        destination: `${WORDPRESS_URL}/wp-admin/:path*`,
        permanent: false,
      },
      {
        source: "/wp-login.php",
        destination: `${WORDPRESS_URL}/wp-login.php`,
        permanent: false,
      },
      // Checkout and the thank-you page are WooCommerce's own pages on WordPress;
      // /api/checkout hands the cart over (NVM Headless Core single-use code).
      {
        source: "/checkout",
        destination: "/api/checkout",
        permanent: false,
      },
      // {
      //   source: "/privacy-policy",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/terms-and-conditions",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/shipping-policy",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/refund-returns",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/coa",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/shop",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/contact",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/partner-program",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/about",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/faqs",
      //   destination: "/",
      //   permanent: false,
      // },
      // {
      //   source: "/track-order",
      //   destination: "/",
      //   permanent: false,
      // },
    ];
  },
};

export default config;
