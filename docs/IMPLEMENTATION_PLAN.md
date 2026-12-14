# Implementation Plan

One phase at a time. Each phase ends with docs updated (`PROJECT_STATUS.md`, `CHANGELOG.md`) and owner sign-off. All work happens on a feature branch, against local/staging.

---

### Phase 1 — Audit & documentation ✅
- **Objective:** understand both projects; document architecture and plan.
- **Files:** `CLAUDE.md`, `README.md`, `.env.example`, `docs/*`.
- **Acceptance:** docs exist; findings separate verified from inferred.

### Phase 2 — Fresh WordPress backend (owner + guided)
- **Objective:** independent local (LocalWP) and later staging WP + WooCommerce.
- **Files:** none in repo (follow `WORDPRESS_SETUP.md`).
- **Dependencies:** owner decisions (see `PROJECT_STATUS.md` → Blockers).
- **Tasks:** install WP/Woo, permalinks, HPOS, store/inventory/shipping/tax/accounts settings, SMTP, 3–5 test products incl. one variable product.
- **Testing:** `/wp-json/wc/store/v1/products` returns the test products.
- **Acceptance:** local backend reachable from the dev machine.
- **Risks:** host lacks PHP 8.1/InnoDB; page cache on Store API.
- **Approval:** owner performs or approves each step; staging host choice.

### Phase 3 — Backend ↔ frontend connection
- **Objective:** secure server-side WordPress layer + bridge plugin skeleton.
- **Files:** `src/env.ts`, `.env.example`, `src/server/wordpress/{http,store-api,bridge}.ts`, `src/lib/{money,wp-urls,rate-limit}.ts`, `integrations/wordpress/NVM Headless Core (`nvm-headless-bridge`)/` (NVM Headless Core (copied unchanged from the reference): auth, me/*, handoff, redeem, health, cart persistence, settings), `.gitignore` (`.local-data/`).
- **Dependencies:** Phase 2; `server-only` package (tiny).
- **Tasks:** env schema; HTTP client with timeouts/bounded retry; bridge client; health check; install NVM Headless Core 2.7.5 + Elite Edge Commerce 0.14.0 (catalogue mode) unchanged; node:test setup for pure modules; fix S1 (untrack SQLite, with approval).
- **Testing:** unit tests; bridge `health` from Next.js against LocalWP.
- **Acceptance:** typed, server-only connection works; no secret in client bundle.
- **Risks:** porting bridge code carries reference assumptions, so review every route.
- **Approval:** bridge scope; untracking `.local-data`.

### Phase 4 — Product catalogue  _(implemented 2026-12-14; webhook connection to staging pending a public URL)_
- **Objective:** replace `src/data/products.ts` with WooCommerce data.
- **Files:** `src/server/catalog.ts`, mapping module, `src/app/shop`, `src/app/products/[slug]`, `ProductCard`, `ProductDetails`, `ShopClient`, `HeaderSearch`, `QuickView`, `/api/webhooks/woocommerce`, `next.config.ts` (`images.remotePatterns`).
- **Tasks:** paginated cached catalogue read with `_fields`; variation mapping; categories/tags/filters/search/related; webhook receiver + cache tags; last-good fallback; decide how COA/batch/lab fields are stored (attributes vs meta).
- **Testing:** catalogue section of checklist; measure WP requests per build.
- **Acceptance:** owner adds a product in WP and it appears without code changes.
- **Risks:** Store API lacks some variation data, so verify; may need small Store API extension.
- **Approval:** product-field model; whether keeping `/products/[slug]` URLs.

### Phase 5 — Cart  _(implemented 2026-12-14; pack discounts removed by owner decision; coupon field deferred to WooCommerce checkout)_
- **Objective:** WooCommerce Store API cart replaces localStorage cart.
- **Files:** `src/context/CartContext.tsx` (becomes a thin client over server state), `src/server/cart/*`, `src/lib/cart-cookie.ts`, `/api/cart/*`, cart components.
- **Tasks:** sealed Cart-Token cookie; add/update/remove/coupon/shipping estimate; mini-cart; errors; pack-discount decision implemented in WooCommerce (or removed).
- **Testing:** cart checklist.
- **Acceptance:** every displayed total comes from WooCommerce.
- **Risks:** pack discounts need server logic (Elite Edge Commerce full mode does NOT match the T2 discounts; needs a separate decision).
- **Approval:** pack discounts yes/no; free-shipping threshold.

### Phase 6 — Checkout & orders  _(implemented 2026-12-14; test orders #86/#87 on staging; branded checkout skin optional, not enabled)_
- **Objective:** handoff to WooCommerce checkout and back.
- **Files:** `/api/checkout`, `/api/cart/adopt`, `src/app/checkout` (becomes a review/redirect step or is removed), `/order-confirmation`, bridge handoff routes, optional checkout skin.
- **Tasks:** single-use codes; return/adopt; confirmation page; skin checkout to match brand.
- **Testing:** checkout checklist with a test gateway (Cash on delivery / Check payments on local).
- **Acceptance:** orders appear in WooCommerce → Orders with correct totals; emails sent.
- **Risks:** cross-domain cookies (use the `shop.` subdomain of the same domain).
- **Approval:** ADR-1 hosted checkout; guest checkout on/off; existing `/checkout` page fate.

### Phase 7 — Payment integration
- **Objective:** chosen gateway in sandbox.
- **Tasks:** install gateway on staging, sandbox keys, webhook config on WP, full payment test matrix (`PAYMENT_INTEGRATION.md`).
- **Acceptance:** all payment outcomes correct; refunds work.
- **Approval:** gateway choice; merchant account.

### Phase 8 — Customer accounts
- **Objective:** bridge-backed accounts; remove local SQLite.
- **Files:** `src/app/api/account/[action]/route.ts`, `src/components/account/AccountClient.tsx`, `src/server/account/*`; delete `src/lib/local-account.ts`, deps `better-sqlite3`, `bcryptjs`, `@types/better-sqlite3`.
- **Tasks:** register/login/logout/reset/details/addresses/password/orders/order detail/pay unpaid order; rate limiting; same-origin guard; track-order.
- **Acceptance:** accounts checklist; customers see only their own data.
- **Approval:** deletion of local account system.

### Phase 9 — CMS & supporting features
- **Objective:** WP-managed content where useful (COA records, FAQs, legal pages, blog if wanted), SEO metadata, contact/newsletter.
- **Approval:** which content moves to WP (keep static what doesn't need editing).

### Phase 10 — Performance & security hardening
- Bundle analysis and dependency trim; security headers/CSP; `npm audit`; image optimisation; cache-header verification.

### Phase 11 — Complete testing
- Full `TESTING_CHECKLIST.md` on staging, including failure scenarios.

### Phase 12 — Production deployment
- `DEPLOYMENT_GUIDE.md` checklist; backups; rollback rehearsal. **Owner approval required.**
