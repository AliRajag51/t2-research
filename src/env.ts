import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/* Every upstream credential and switch, validated once at boot.

   Server variables never reach the browser. All WordPress variables are
   optional: a missing value means "the store is not connected yet", which the
   storefront reports honestly. It never guesses a host or a key, and it must
   never point at another project's backend. See docs/ENVIRONMENT_SETUP.md. */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]),
    /** Base URL of THIS project's WordPress (HTTPS outside local development). */
    WOOCOMMERCE_URL: z.string().url().optional(),
    /** NVM Headless Core bridge key: WooCommerce -> Headless Core on WordPress. */
    NVM_BRIDGE_KEY: z.string().min(32).optional(),
    /** Seals the cart and session cookies (Phase 5). 32+ random characters. */
    CART_SESSION_KEY: z.string().min(32).optional(),
    /** Elite Edge Commerce storefront webhook secret (Phase 4). */
    WOOCOMMERCE_WEBHOOK_SECRET: z.string().min(16).optional(),
    WOOCOMMERCE_API_TIMEOUT_MS: z.coerce.number().int().min(500).max(15000).default(5000),
    SITE_URL: z.string().url().default("http://localhost:3000"),
  },
  client: {},
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    WOOCOMMERCE_URL: process.env.WOOCOMMERCE_URL,
    NVM_BRIDGE_KEY: process.env.NVM_BRIDGE_KEY,
    CART_SESSION_KEY: process.env.CART_SESSION_KEY,
    WOOCOMMERCE_WEBHOOK_SECRET: process.env.WOOCOMMERCE_WEBHOOK_SECRET,
    WOOCOMMERCE_API_TIMEOUT_MS: process.env.WOOCOMMERCE_API_TIMEOUT_MS,
    SITE_URL: process.env.SITE_URL,
  },
  /** Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /** Empty strings are treated as undefined. */
  emptyStringAsUndefined: true,
});
