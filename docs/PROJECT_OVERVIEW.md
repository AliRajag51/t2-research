# Project Overview — T² Research Labs

Headless eCommerce store. **Next.js** renders the storefront. **WordPress + WooCommerce** (a fresh, independent install) is the source of truth for products, prices, stock, cart, checkout, orders, customers and payments.

- **Repo:** `github.com/AliRajag51/t2-research` (branch `main`)
- **Current hosting (frontend):** Vercel (`t2-research-bice.vercel.app` is the fallback site URL in `src/app/layout.tsx`)
- **Backend:** not created yet (Phase 2)
- **Reference project (read-only):** `D:\custom headless projects\elite-edge-biotech`. See `REFERENCE_PROJECT_AUDIT.md`

## Current state of the frontend (audited 2026-12-13)

| Area | State | Notes |
|---|---|---|
| Framework | Next.js 15.5.29 (installed; `^15.2.3` in package.json), React 19, TypeScript 5.9, Tailwind v4, T3 Env, Zod 3 | Bootstrapped with create-t3-app (no tRPC/Prisma/auth) |
| Pages | `/`, `/shop`, `/products/[slug]`, `/cart`, `/checkout`, `/account/[[...section]]`, `/track-order`, `/coa`, `/contact`, `/about`, `/faqs`, `/partner-program`, legal pages | Design complete |
| Products | **Hardcoded**: 25 products in `src/data/products.ts` (3 categories), prices marked "temporary demo values" | Must move to WooCommerce |
| Cart | **Client-only**: `src/context/CartContext.tsx`, localStorage key `100-peptides-cart-v1`, prices and pack discounts computed in the browser | Must become a WooCommerce Store API cart |
| Pack discounts | Client-side 5/10/15/20% in `src/data/product-detail-config.ts` | Needs a decision; must be computed by WooCommerce if kept |
| Checkout | **UI only**: no order is created, flat $10 shipping estimate, free shipping at $150, "No payment is collected" | To be replaced by a WooCommerce checkout handoff |
| Accounts | **Local SQLite** (`better-sqlite3` + `bcryptjs`) in `src/lib/local-account.ts` and `src/app/api/account/[action]/route.ts`. Local orders table is always empty | Must be replaced by WordPress users and WooCommerce customers. Does not work on Vercel (read-only, ephemeral filesystem) |
| Track order | Simulated (`setTimeout`) | Connect later |
| Contact / newsletter | `mailto:` via `NEXT_PUBLIC_*` env vars | Acceptable for now |
| COA library | Static data `src/data/coa-records.ts`, PDFs in `public/` | Decide whether WP manages it (Phase 9) |
| Env | `src/env.ts` validates only `NODE_ENV`; `.env.example` has no real variables; `.env.local` is empty | Phase 3 |
| Tests | None | Add targeted tests for the server layer |

## Goals

The owner's rules are summarised in `CLAUDE.md`, and the phases are in `IMPLEMENTATION_PLAN.md`. In short: native WooCommerce flow end to end, minimal plugins, low server load, production-grade security, nothing copied from the reference except vetted technical patterns.
