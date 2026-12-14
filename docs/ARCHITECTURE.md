# Architecture

Status: **Proposed** (Phase 1). Nothing below is implemented yet unless marked.

## 1. Target architecture

```
                    ┌──────────────────────────── Next.js (Vercel) ────────────────────────────┐
Browser ──HTTPS──>  │ Pages (RSC, static + ISR)   Route Handlers / Server Actions (server-only) │
                    │  /shop /products/[slug]      /api/cart/*      (Store API, Cart-Token jar) │
                    │                              /api/account/*   (bridge, session cookie)    │
                    │                              /api/checkout    (mint handoff → 303)        │
                    │                              /api/cart/adopt  (return from WooCommerce)   │
                    │                              /api/webhooks/woocommerce  (verify Woo webhook HMAC)   │
                    └──────────────┬───────────────────────────────────────────────────────────┘
                                   │ server-to-server only (secrets never reach the browser)
                    ┌──────────────▼──────────── WordPress + WooCommerce (own host) ───────────┐
                    │ Store API  wc/store/v1  (public catalogue, cart)                         │
                    │ NVM Headless Core (`nvm-headless-bridge`)  nvm/v1  (auth, me/*, handoff, redeem)  key-gated      │
                    │ Native checkout page + payment gateway → order → emails                  │
                    │ Native webhooks → /api/webhooks/woocommerce                                        │
                    └──────────────────────────────────────────────────────────────────────────┘
```

## 2. Responsibilities

| Layer | Owns | Must not |
|---|---|---|
| Next.js | UI, routing, rendering, caching, secure server orchestration, input validation | Compute prices/totals/discounts/tax/shipping; create orders; hold payment data |
| WordPress | Users, content, admin dashboard | Render the public storefront |
| WooCommerce | Products, stock, cart arithmetic, coupons, shipping, tax, checkout, payments, orders, emails, refunds | — |
| NVM Headless Core (`nvm-headless-bridge`) (custom, small) | Only what native APIs can't do safely: cookie-less auth for the storefront, customer-scoped account reads, cart↔checkout handoff | Business rules, pricing |
| Elite Edge Commerce 0.14.0 (catalogue mode) | `extensions.ee` product contract (one Store API request per 100 products) and signed product-change webhooks | Promotions (full mode stays off) |

## 3. Architecture decisions (ADRs)

**ADR-1 restored later on 2026-12-14 by the owner: checkout and the thank-you page are WooCommerce's own pages on WordPress, reached through Core's single-use handoff (`/api/checkout`) and left through `/api/cart/adopt`. Implemented. The intermediate decision follows.**

**ADR-1 (superseded 2026-12-14 by the owner, then restored the same day): the checkout form is on the Next.js site and WooCommerce's Store API checkout processes it (validation, totals, order, emails). Implemented with Cash on delivery. A future card gateway must support WooCommerce's block/Store API checkout. The original proposal follows for history.**

~~ADR-1: hosted WooCommerce checkout through a handoff (recommended).~~
The cart lives in the Store API from the first click. At checkout the server mints a single-use 120 s code, and the browser is 303-redirected to WooCommerce's own checkout page, skinned to match. *Why:* every WooCommerce gateway works there, including redirect/3-D Secure gateways and high-risk-merchant gateways that don't support headless processing. WooCommerce validates totals and stock and creates orders exactly once, and orders, emails and stock follow the native lifecycle. *Trade-off:* the checkout page is rendered by WordPress (one domain hop; use `checkout.<domain>` or `shop.<domain>`). *Alternative:* fully headless Store API `POST /checkout`, viable only if the chosen gateway documents Store API/Blocks payment support. Revisit in Phase 7.

**ADR-2: Store API for catalogue and cart; no GraphQL.**
The Store API is public (no keys) for reads, and cart writes use a `Cart-Token`. *Why:* native, maintained by WooCommerce, no extra plugin (WPGraphQL/CoCart rejected as unnecessary layers). `wc/v3` with consumer keys is used server-side only, and only where the Store API lacks data.

**ADR-3: Route Handlers + Server Actions; no tRPC.**
The reference uses tRPC + TanStack Query. The new project has neither, and a small number of endpoints doesn't justify the dependencies. Zod validates at every boundary. Revisit if client-side server state gets complex.

**ADR-4: Encrypted HttpOnly cookies for cart token and session.**
The Cart-Token and WordPress session credential are stored server-sealed (AES-GCM) in HttpOnly, Secure, SameSite=Lax cookies. Readable cookies are display-only (e.g. cart count). Ported from the reference `cart-jar` / `session-cookie`.

**ADR-5: Caching = static + ISR + webhook tag revalidation.**
Catalogue pages are static with `revalidate: 3600` and cache tags (`catalog`, `product:<id>`). Native WooCommerce webhooks (`product.created/updated/deleted`, HMAC-SHA256 with the delivery secret) call `/api/webhooks/woocommerce`, which verifies the raw body and calls `revalidateTag`. Cart/account/checkout responses are always `no-store`.

**ADR-6: Remove the local SQLite account system.**
It duplicates WordPress users, can't persist on Vercel, and its DB is committed to Git. It will be replaced by bridge-backed accounts in Phase 8 (removal needs approval).

**ADR-7: No Redis, queues, extra DBs or microservices.**
Not justified without profiling. In-process rate limiting and webhook dedupe are acceptable for a single region. Revisit only if multi-instance abuse is observed.

## 4. Resource impact (expected)

| Decision | WordPress load | Notes |
|---|---|---|
| Static catalogue + webhook revalidation | ~0 PHP requests per page view; one paginated catalogue read per revalidation | Biggest saving |
| Store API cart | 1 PHP request per cart action | Unavoidable and correct |
| Hosted checkout | Checkout page load + payment, same as classic Woo | — |
| `me` memoised 60 s | ≤1 bridge call per customer per minute | — |
| No polling, mutations never auto-retried | Prevents load amplification during WP incidents | — |

## 5. Failure behaviour

- WordPress down: cached catalogue pages keep serving (last-good). Cart/checkout/account show a clear "temporarily unavailable" message, with no retry loops.
- Reads: 5 s timeout, at most one retry with backoff for 429/503 (honour `Retry-After` ≤3 s). Writes: 10 s timeout, never auto-retried.
