# Plugin Audit

Audited 2026-12-13. Sources: the reference project's plugin source (custom plugins: **Verified**) and documentation mentions (third-party plugins: **Inferred**; the live plugin list was not inspected).

Decision categories: **REQUIRED** · **OPTIONAL** · **NOT REQUIRED** · **NEEDS REVIEW** · **REPLACE**

## 1. Custom plugins from the reference

| Plugin | Purpose | Required | Resource Impact | Alternative | Decision |
|---|---|---|---|---|---|
| NVM Headless Core: auth + account (`signin`, `register`, `logout`, `lost-password`, `reset-password`, `me/*`) | Lets Next.js sign customers in against WordPress users and read/write their WooCommerce customer data and orders, with ownership checks | Yes | Low (one PHP request per account action; `me` memoised 60 s) | WooCommerce REST `wc/v3/customers` with admin keys (unsafe, because it trusts client ids); JWT plugins (extra dependency, token-in-browser) | **REQUIRED**: installed unchanged (owner decision) |
| NVM Headless Core: checkout handoff (`handoff-code`, `confirm-handoff`, `redeem-code`, `redeem-auth`) | Moves the Store API cart and the signed-in session to native WooCommerce checkout and back, using single-use 120 s codes | Yes, if checkout is hosted by WooCommerce (recommended) | Low | Fully headless Store API checkout, which only works with gateways that support it | **REQUIRED** (port) |
| NVM Headless Core: native cart persistence (`cart-persistence.php`, `account-cart.php`) | Merges guest carts into account carts on login; restores saved carts | Yes | Low–medium (session/usermeta writes on cart changes) | WooCommerce's native persistent cart covers part of it | **REQUIRED** (port, verify with the local fixture) |
| NVM Headless Core: `health` | Operator diagnostics, key-gated | Useful | Negligible | — | **OPTIONAL** (keep, small) |
| NVM Headless Core: `track-order` | Guest order lookup | Matches the existing `/track-order` page | Low | WooCommerce order-tracking shortcode on WP | **OPTIONAL** (Phase 8+) |
| NVM Headless Core: checkout skin | Restyles WooCommerce checkout to match the storefront | Recommended for UX | Low (CSS + template) | Block theme styling of the checkout page | **OPTIONAL** (Phase 6) |
| NVM Headless Core: storefront router | 301-redirects WordPress front-end URLs to Next.js once Next.js "owns traffic" | Yes at launch, for a clean cutover | Low | Theme template redirect, or a server rule | **NEEDS REVIEW** (simplify; a fresh site has no legacy SEO URLs) |
| NVM Headless Core: maintenance (`status`) | Maintenance-mode flag | No | Low | Vercel/hosting maintenance page | **NOT REQUIRED** |
| NVM Headless Core: shipping rules (`shipping-rule`) | Exposes a site shipping rule to the storefront | Depends on shipping design | Low | Native shipping zones + Store API cart totals | **REPLACE** with native |
| NVM Headless Core: observation/telemetry (`observation.php`, ~1,000 lines) | Passive journey logging | No | Medium (writes logs on hooks) | WooCommerce logs + hosting logs | **NOT REQUIRED** |
| NVM Headless Core: affiliate (`affiliate-*.php`) | AffiliateWP transport | No | Low | — | **NOT REQUIRED** (revisit if a partner program launches; `/partner-program` page exists) |
| NVM Headless Core: store reviews | Store-level reviews | No | Low | Native product reviews via Store API | **NOT REQUIRED** |
| Elite Edge Commerce: `extensions.ee` product contract | One request per 100 products incl. variation price/stock | Performance optimisation | Reduces requests | Store API `products` + variations reads, cached | **OPTIONAL** (measure in Phase 4 first) |
| Elite Edge Commerce: signed debounced revalidation webhook | Tells Next.js a product changed | Yes (the behaviour, not necessarily this plugin) | Low (Action Scheduler job, 10 s debounce) | **Native WooCommerce webhooks** (`product.updated/created/deleted`, HMAC-SHA256) | **REPLACE** with native first |
| Elite Edge Commerce: pack offers | Tiered quantity discounts calculated in the WooCommerce cart | The new frontend shows pack discounts (5/10/15/20%) | Low (cart hook) | Small custom hook, or a discount-rules plugin | **NEEDS REVIEW**: owner decides whether pack discounts exist; if so they **must** be computed in WooCommerce |
| Elite Edge Commerce: storage-box gift, Sale Challenge, campaigns | Site promotions | No | Low | Coupons | **NOT REQUIRED** |
| Elite Edge Commerce: product FAQs/research/compliance meta | Extra product fields | Maybe (COA, batch, lab, purity fields exist in the new design) | Low | Native product attributes / custom fields, exposed via Store API extension | **NEEDS REVIEW** (Phase 4) |
| Elite Edge Reviews | Bulk review admin + storefront submit | No | Low | Native WooCommerce reviews | **NOT REQUIRED** (Phase 9 optional) |
| mu `ee-checkout-clean.php` | Hides specific third-party popups on checkout | No | — | Not needed without those plugins | **NOT REQUIRED** |
| mu `ee-unpaid-order-cleanup.php` | Repairs ByteNFT breaking unpaid-order cancellation | Only if that gateway is used | — | Use a gateway that doesn't break core behaviour | **NOT REQUIRED** (keep as a pattern) |

## 2. Third-party plugins mentioned in the reference

| Plugin | Purpose | Required | Resource Impact | Alternative | Decision |
|---|---|---|---|---|---|
| WooCommerce | Commerce engine | Yes | Core | — | **REQUIRED** |
| Action Scheduler | Background jobs | Bundled with WooCommerce | Low | — | **REQUIRED** (comes with Woo) |
| Payment gateway (NMI / Square / ByteNFT / other) | Card payments | Yes | Varies | Depends on merchant account | **NEEDS REVIEW**: owner must choose a gateway approved for this product category; see `PAYMENT_INTEGRATION.md` |
| SMTP plugin (e.g. FluentSMTP / WP Mail SMTP) | Reliable transactional email | Yes | Low | Host mail (unreliable) | **REQUIRED** (one, free tier) |
| Rank Math SEO (headless support) | SEO meta from WP | No for launch | Medium (extra REST reads) | Next.js `generateMetadata` from product data | **OPTIONAL** |
| Contact Form 7 | Contact form | No | Low | Next.js route handler + SMTP, or the existing mailto | **REPLACE** / **OPTIONAL** |
| Brevo | Newsletter | No | External | Existing mailto approach for now | **OPTIONAL** (Phase 9) |
| AffiliateWP | Affiliates (paid) | No | Medium | — | **NOT REQUIRED** |
| Stape / GTM | Server-side analytics | No | Medium | Add later | **OPTIONAL** |
| Affirm | Financing messaging | No | Low | — | **NOT REQUIRED** |
| WoodMart (theme) | Front-end theme | No (headless) | High | Lightweight default block theme (Twenty Twenty-Five) | **NOT REQUIRED** |
| Research Gate Pro | Age popup on WP pages | No | Low | Storefront `ResearcherGate` already exists | **NOT REQUIRED** |
| PepReviews Pro | Reviews badge | No | Low | — | **NOT REQUIRED** |
| Peptide Compliance Registration | Purchase gate | No (inactive in reference) | — | — | **NOT REQUIRED** |
| LiteSpeed Cache / Cloudflare | Page cache for WP front end | WP front end is not served to visitors | — | Object cache only if profiling demands it | **NEEDS REVIEW** (host-dependent; **must exclude** `/wp-json/wc/store/*`, cart, checkout and account pages from page caching) |

## T2 Pack Discounts (this project's own, 2026-12-14)
`integrations/wordpress/t2-pack-discounts/t2-pack-discounts.php`, about 130 lines, no settings screen, no external requests, no database tables. Applies the Bundle & Save tiers inside WooCommerce's cart totals and records them on order lines. Separate from the two reference plugins, which stay unchanged. Status: installed and active on t2researchlabs.com (2026-12-14, owner-approved), tested with live carts.

## T2 Forms (this project's own, 2026-12-14)
`integrations/wordpress/t2-forms/t2-forms.php`, about 150 lines. Contact and newsletter emails from the storefront via `wp_mail` (delivered by FluentSMTP). Routes need the bridge key, so browsers cannot call them. Status: installed and active on t2researchlabs.com (2026-12-14), tested.

## 3. Minimum plugin stack for the new website

1. **WooCommerce** (includes Action Scheduler and the Store API)
2. **NVM Headless Core (`nvm-headless-bridge`)**: NVM Headless Core, copied unchanged from the reference (auth, account, handoff, cart persistence, health). Written in Phase 3.
3. **One payment gateway** that supports native WooCommerce checkout (chosen by the owner)
4. **One SMTP plugin**
5. **Elite Edge Commerce 0.14.0**, unchanged, in **catalogue mode** (`ee_commerce_mode=catalogue`, set before activation): product contract + webhooks only; pack offers, storage gift and Sale Challenge are not loaded.

Theme: a lightweight default block theme (only checkout, receipt and account pages render on WordPress).

Everything else starts **off** and is added only with a documented reason.
