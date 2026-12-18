# Project Status

_Last updated: 2026-12-14_

## Domains (owner, 2026-12-14)
- **Frontend:** `https://www.t2researchlabs.com` (Vercel; DNS already points there).
- **Backend:** `https://t2researchlabs.com` (Hostinger WordPress). This is the former staging install moved to the domain (same bridge key, plugins and 25 products); it is now the **production** backend, so changes to it follow the production-change rules. Local `.env.local` points at it.

## Backend details
- Former URL: `https://likely-darkred-hornet-34.hostingersite.com` (no longer answers). WordPress 7.2, PHP 8.3, WooCommerce 11.3.2, HPOS on, block checkout on.
- AI access: MCP server `novamira-t2researchlabs-c` (points at `https://t2researchlabs.com/wp-json/mcp/novamira`) (Novamira; local Claude Code config, not in the repo). Changes need owner approval in **Novamira → AI Activity** and are recorded there for 30 days (restorable).
- Public Store API verified: `/wp-json/wc/store/v1/products` returns all 25 products.

## Completed
- Phase 1: audit and documentation.
- Phase 2 (staging part):
  - Settings: search engines discouraged, stock management on (hold 60 min, low-stock alert at 5), coupons on, guest checkout on, account creation at checkout and in My Account on (username and password-setup link generated), sell/ship to US only, email sender name "T2 Research Labs".
  - Shipping zone "United States" (updated 2026-12-18, owner approved): Free FedEx Ground Shipping at a $250.00 minimum (instance 2), FedEx Ground Shipping $15.00 (flat rate, instance 1), FedEx Priority Shipping (2-Day) $25.00 (flat rate, instance 3). Previously $10 flat, free at $150.
  - Catalogue imported from `src/data/products.ts`: categories Research Peptides (id 16), Peptide Blends (17), Research Compounds (18); global attribute **Strength** (`pa_strength`); 25 published products (ids 12–49), 19 simple and 6 variable (GHK-Cu, MOTS-C, NAD+, Retatrutide, TB500, Tirzepatide) with 13 variations; SKUs `T2-<SLUG>-<STRENGTH>`; menu order = storefront order; 34 images imported from the Vercel deployment (main, gallery and variation images).
  - Tirzepatide spelling fixed in `src/data/products.ts` (name and slug; image filenames unchanged) and sent to staging (product 46).

- Phase 3 (branch `phase-3-backend-connection`, not committed yet):
  - Owner decision: use the reference plugins **unchanged**. Installed on staging: **NVM Headless Core 2.7.5** and **Elite Edge Commerce 0.14.0** in **catalogue mode** (`ee_commerce_mode=catalogue`, set before activation; promotions off). No Reviews plugin, no mu-plugins. Sources in `integrations/wordpress/` (byte-identical to the reference).
  - Bridge key generated locally, stored in `.env.local` (git-ignored) and in the staging option `nvm_bridge_secret`. Core traffic owner stays `wordpress`; Core frontend URL and Commerce webhook settings are still unset (Phase 4/6).
  - Next.js: `src/env.ts` (server-only WordPress variables), `src/lib/wp-urls.ts`, `src/server/errors.ts`, `src/server/wordpress/bridge.ts`, `src/server/wordpress/store-api.ts`, `/api/integration-health` (key-gated); dependency `server-only`.
  - Verified: health check returns ok (Core 2.7.5, Commerce 0.14.0, WooCommerce 11.3.2, 25 products, `extensions.ee` present with `projection: 1`); missing or wrong key gives 401; neither secret appears in client bundles or HTML; typecheck and lint pass.
  - Security S1 fixed: `.local-data/` untracked and ignored; local accounts still work.

- Phase 4 (same branch, not committed yet): the storefront catalogue now comes from WooCommerce.
  - `src/server/catalog.ts` reads the Store API (menu order, `_fields`, 1 request per 100 products), maps it with `src/lib/catalog-mapping.ts` to the existing `Product` type and caches it 1 h (tag `catalog`) with a last-good fallback. `CatalogProvider` passes it to client components; the hardcoded array in `src/data/products.ts` is gone (types kept).
  - Product pages are prerendered from the live catalogue (25) and revalidate hourly; removed/unknown slugs return 404.
  - Signed webhook receiver `/api/webhooks/woocommerce` revalidates the catalogue immediately on `ee.product`/`ee.catalog`/`product.*`. Implemented and tested locally; **not yet connected** on staging (needs a public URL, see blocker 10).
  - Tirzepatide rename approved on staging (product 46).
  - Verified: unit tests 14/14, typecheck, lint, production build, secret scan, route smoke test, webhook security cases.

- Phase 5 (same branch, not committed yet): the cart is the WooCommerce cart.
  - `/api/cart` (GET, DELETE) and `/api/cart/items` (POST add, PATCH quantity, DELETE line) proxy the Store API server-side; the Cart-Token lives sealed in the HttpOnly cookie `t2_cart`. Same-origin check and Zod validation on every change; no automatic retries (one documented exception: an add-to-cart rejected for an expired token is resent once with a new cart, which cannot double-apply).
  - Cart drawer, cart page and checkout summary show WooCommerce's prices, shipping and totals. Pack discounts removed (owner decision).
  - Verified end to end against staging (see CHANGELOG).

- Phase 6: **final owner decision (2026-12-14): checkout and the thank-you page are on WordPress** (hosted handoff, Cash on delivery). The on-site form below was built, then removed.
  - Form on `/checkout`; `POST /api/checkout/place` → WooCommerce Store API checkout creates the order; `/order-confirmation` shows it from WooCommerce. Cash on delivery only. Test orders #88 (API) and #89 (storefront).
  - Superseded (kept here for history):
  - `/api/checkout` → NVM Headless Core single-use code → WooCommerce checkout page (guest checkout; Check payments on staging) → "Back to shop" → `/api/cart/adopt` → `/order-confirmation`.
  - Your `/checkout` page is now an order review (summary + research acknowledgement + "Continue to secure payment").
  - Staging: coming-soon off, Check payments on, Core frontend URL `http://localhost:3000`, Core page paths set.
  - Verified with test orders #86 and #87 (see CHANGELOG). Test orders #86–#89 can be trashed in WP Admin → WooCommerce → Orders.

- Track Order (`/track-order`) shows real WooCommerce orders (order number + billing email, via NVM Headless Core). No carrier tracking yet.

## In progress
- Phase 2 leftovers (owner): store address, timezone, real prices and stock.

## Pending
- Phases 4–12 (see `IMPLEMENTATION_PLAN.md`).

## Blockers: owner decisions/information needed
1. **Production WordPress host** and domain plan (`shop.<domain>`).
2. **Payment gateway / merchant account** approved for this product category.
3. ~~Pack discounts~~ decided 2026-12-14: removed.
4. **Shipping:** confirm $10 flat / free over $150 and carriers. (Free shipping now listed first on staging, so it is selected automatically at $150+.)
5. **Tax:** collect sales tax? Which states? (Currently off.)
6. **SMTP provider** and sending domain.
7. **Real prices and stock quantities.** Imported prices are the demo values from the code (mostly $50; some strengths share one price). Stock is "in stock" without quantity tracking.
8. **Product data model:** extra fields (COA PDF, batch/lot, purity, lab, storage) to edit in WP.
9. **Vercel access:** confirm production deploys from `main`.
10. **Webhook target for Phase 4:** staging WordPress cannot reach `localhost`. Use a Vercel Preview URL (needs `.env` vars on Vercel Preview) or rely on the hourly refresh locally.

## Known issues
- Core is set for the live storefront (frontend `https://www.t2researchlabs.com`, localhost kept as an extra origin, checkout skin on). "Back to shop" on WordPress always returns to www, also when testing locally. **Traffic owner is `nextjs` since 2026-12-14:** the naked domain's customer pages 301 to www; checkout, thank-you, wp-admin and the APIs stay on WordPress.
- Checkout and thank-you pages are styled by the T² Checkout Brand plugin 1.1.0 (installed on WordPress) on top of the unchanged NVM Headless Core 2.7.5.
- `www.t2researchlabs.com` serves the old `main` build until PR #1 is merged; Vercel Production env vars must be set first.
- Catalogue, cart and checkout run on WooCommerce; accounts are still local (account phase). The storefront cannot yet show order details itself; customers get WooCommerce's emails.
- Core frontend URL is `http://localhost:3000` (local testing). Must change to the Vercel Preview/production URL before those are tested.
- Coupons are supported by WooCommerce but the storefront has no coupon field yet; customers can enter one on the WooCommerce checkout page (Phase 6).
- COA library rows are demo placeholders until real COA PDFs are set in WordPress (`ee.coa_url`).
- Pre-existing: page titles repeat "| T² Research Labs" (page titles already include it and the layout template adds it again).
- WooCommerce "Coming soon" mode is on (store pages only). Must be turned off before checkout handoff testing (Phase 6).
- Unneeded Hostinger plugins (AI, Hub, Reach) are active; review before production (resource use).
- Heavy frontend dependency set (`PERFORMANCE_OPTIMIZATION.md`).

## Latest technical decisions
- **Bundle & Save restored (2026-12-14, owner):** WooCommerce charges the tiers through the small T2 Pack Discounts plugin; the storefront previews them. Plugin installed and tested on t2researchlabs.com; storefront code merged to main 2026-12-14.
- **Checkout and thank-you page on WordPress (ADR-1 restored, 2026-12-14):** "Proceed to Checkout" → `/api/checkout` → Core handoff → WooCommerce checkout (Cash on delivery) → WooCommerce thank-you page → "Back to shop" → `/api/cart/adopt`. Implemented; live test pending (staging host unreachable during the change).
- ~~Hosted WooCommerce checkout via single-use handoff (ADR-1)~~ superseded 2026-12-14 by the owner: on-site checkout form, WooCommerce Store API checkout processes the order. Implemented. Future card gateways must support the WooCommerce block/Store API checkout.
- Store API for catalogue and cart; no GraphQL (ADR-2). Proposed.
- Route Handlers instead of tRPC (ADR-3). Proposed.
- ~~Native WooCommerce webhooks for revalidation (ADR-5)~~ superseded: Elite Edge Commerce's signed, debounced `ee.*` webhooks (owner chose the exact reference plugins).
- Reference plugins used unchanged; storefront side ported without telemetry/campaign/affiliate modules. Implemented.
- Single-strength products are **simple** products, multi-strength are **variable** products, both with the global Strength attribute. Implemented on staging.

## Next recommended task
Owner tries the checkout in a browser, then review and commit of the Phase 3–6 branch (feature branch, PR, never `main`). Later: a card gateway (must support WooCommerce's Store API/block checkout so the form stays on this site) and the accounts phase.
