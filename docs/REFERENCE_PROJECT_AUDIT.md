# Reference Project Audit — Elite Edge Biotech

- **Location:** `D:\custom headless projects\elite-edge-biotech` (READ-ONLY)
- **Remote:** `github.com/AliRajag51/Elite-Edge-Biotech`
- **Audited:** 2026-12-13 (Phase 1). Method: read the project's own docs (`AGENTS.md`, `docs/architecture.md`, `docs/agent-rules/*`, `integrations/wordpress/**/README.md`), plugin headers, REST route registrations, `package.json` and env key names. Values in env files were **not** read.

Legend: **[Verified]** seen in source/docs · **[Inferred]** from documentation mentions only · **[Unknown]** not available locally.

---

## 1. Architecture (Verified)

```
Browser ──> Next.js 15 (App Router, Vercel)
              │  catalogue: Store API, cached 1h + tag-revalidated by signed webhook
              │  cart:      Store API via server-held, AES-GCM encrypted "cart jar" cookie (Cart-Token)
              │  account:   NVM bridge (nvm/v1/*) with HttpOnly session cookie
              │  checkout:  GET /api/checkout → 120 s single-use handoff code → 303 to WooCommerce checkout
              ▼
WordPress + WooCommerce (live: eliteedgebiotech.com)
   ├─ NVM Headless Core (generic bridge plugin)
   ├─ Elite Edge Commerce (site plugin: product contract + webhooks + pack offers)
   ├─ Elite Edge Reviews (review admin + storefront review submit)
   └─ 2 mu-plugins (checkout popup cleanup, unpaid-order cleanup repair)
```

Key point: **payment and order creation happen on WooCommerce's own checkout page**, not in Next.js. The storefront fills a real WooCommerce cart and hands it over. This is the most reliable pattern for gateways that do not support headless checkout.

## 2. Storefront stack (Verified)

Next.js 15.5, React 19, strict TS, tRPC v11 + TanStack Query, Zod 4, SuperJSON, T3 Env, Tailwind v4, nodemailer, pino, pdfjs-dist + @napi-rs/canvas (COA PDF previews), Playwright (e2e).

Relevant files:

| Concern | Path |
|---|---|
| Env schema | `src/env.ts` |
| Store API transport + retry ladder | `src/server/wordpress/store-transport.ts`, `store-api.ts` |
| Catalogue read (dedupe, last-good fallback) | `src/server/catalog.ts`, `src/server/wordpress/catalog.ts`, `catalog-mapping.ts` |
| Cache tags | `src/server/cache.ts`, `cache-tags.ts` |
| Bridge transport (key-gated) | `src/server/wordpress/bridge.ts` |
| Checkout handoff | `src/server/wordpress/handoff.ts`, `src/app/api/checkout/route.ts`, `src/app/api/cart/adopt/route.ts` |
| Webhook receiver | `src/app/api/webhooks/woocommerce/route.ts`, `src/server/wordpress/webhooks.ts` |
| Cart identity (encrypted cookie) | `src/lib/cart-jar.ts`, `cart-cookie.ts`, `cart-session.ts`, `src/server/cart/*` |
| Session cookie | `src/lib/session-cookie.ts`, `src/server/account/session.ts` |
| Rate limiting | `src/lib/rate-limit.ts` |
| URL/redirect guards | `src/lib/wp-urls.ts` |
| Money (minor units, display only) | `src/lib/money.ts` |
| Account service | `src/server/account/service.ts` |

## 3. WordPress plugins in source (Verified)

| Plugin | Version | Size | Role |
|---|---|---|---|
| NVM Headless Core (`nvm-headless-bridge/`) | 2.7.5 | ~6,750 PHP lines | Auth (`signin`, `register`, `logout`, `lost-password`, `reset-password`, `redeem-auth`), account (`me`, `me/update`, `me/orders`, `me/order`, `me/addresses`, `me/address`, `me/password`, `me/downloads`, `me/payment-methods*`), `handoff-code`, `confirm-handoff`, `redeem-code`, `health`, `track-order`, `status` (maintenance), `shipping-rule`, `affiliate/*`, store reviews, native cart persistence, checkout skin, storefront router (301 cutover), observation/telemetry (~1,000 lines) |
| Elite Edge Commerce | 0.14.0 | 14 files | `extensions.ee` Store API product contract (variation projection → one request per 100 products), signed `ee.product/ee.catalog/ee.content/ee.reviews` webhooks via Action Scheduler (10–30 s debounce), pack offers, storage-box gift, sale challenge, product FAQs/research/compliance meta, `ee/v1/product-categories` |
| Elite Edge Reviews | 0.7.0 | 6 files | Admin bulk review entry, storefront review submit (pending moderation) |
| mu: `ee-checkout-clean.php` | 1.1.0 | — | Hides third-party popups on checkout pages (WoodMart/Research Gate Pro/PepReviews specific) |
| mu: `ee-unpaid-order-cleanup.php` | 1.0.0 | — | Repairs WooCommerce unpaid-order cancellation broken by ByteNFT gateway |

## 4. Third-party WordPress plugins/services (Inferred — from doc mentions only)

The installed plugin list of the live site was **not** inspected (no WordPress access; and it is production). Mentioned: WooCommerce, Action Scheduler (bundled with Woo), Rank Math SEO (headless support), AffiliateWP, Stape GTM, Contact Form 7, Brevo (newsletter), Affirm (messaging), NMI / Square / ByteNFT (payment), WoodMart theme, Research Gate Pro (age popup), PepReviews Pro, LiteSpeed / Cloudflare (hosting caches), Peptide Compliance Registration (no longer active). See `PLUGIN_AUDIT.md`.

## 5. Reusable functionality (recommended)

1. **Checkout handoff pattern** (cart in Store API → single-use code → native WooCommerce checkout → return/adopt). Highest value; avoids rebuilding payment.
2. **Bridge auth/account endpoints** (signin/register/password reset/me/orders/addresses) — WordPress users and WooCommerce customers stay the source of truth.
3. **Encrypted cart-token cookie** (`cart-jar`) and owner binding.
4. **Store API transport discipline**: timeouts (5 s read / 10 s write), one earned retry, never retry mutations, `_fields`, request dedupe, last-good catalogue fallback.
5. **Signed, debounced revalidation webhook** + Next.js cache tags.
6. **Security helpers**: rate limiter, redirect/URL guards, same-origin mutation guard, raw-body webhook verification with dedupe.
7. **Unpaid order cleanup** concept — only if the chosen gateway breaks WooCommerce's hold-stock cancellation.

**Owner decision (2026-12-14):** the two main plugins (NVM Headless Core 2.7.5, Elite Edge Commerce 0.14.0) are reused **unchanged**; Commerce runs in catalogue mode. Elite Edge Reviews and the mu-plugins are not used. The storefront side is ported without the telemetry, campaign and affiliate modules.

## 6. Not required / legacy

- Observation/telemetry system (bridge `observation.php`, Commerce observation classes, browser telemetry libs, `tools/production-monitor/*` Python watcher, request-budget tooling, release-integrity tooling). It's a large maintenance surface for a new store.
- Affiliate (AffiliateWP) transport, Sale Challenge, storage-box gift, campaign files (Black Friday/Cyber Monday), blog compliance gate, COA PDF rendering pipeline (`pdfjs-dist` + `@napi-rs/canvas`: heavy).
- Legacy `ee_guest_cart` local-picks compatibility path.
- Site-specific mu-plugin `ee-checkout-clean.php` (WoodMart/third-party-popup specific).
- tRPC + TanStack Query + SuperJSON: workable, but they add dependencies the new project doesn't have. Native Route Handlers and Server Actions cover the need (see `ARCHITECTURE.md` ADR-3).

## 7. Legacy issues observed

- `README.md` says "State: scaffold, no backend", while `AGENTS.md` describes a live production backend. The docs drifted out of sync.
- Bridge `IDENTITY_CID_COOKIE` (`tpc_cid`) is a leftover from another client (noted in its own README).
- Many plugin versions are mid-rollout or "local candidates" (Core 2.7.2 etc.). The source tree is not necessarily what is installed live.
- Pack-offer rules have changed several times (README vs order-flow doc disagree: "10%/15%" vs "buy 2 get 1"). Business rules drifted.
- A ByteNFT gateway bug required a repair mu-plugin. This shows the risk of high-risk-merchant gateways.

## 8. Security observations

- Good: all secrets server-only, HttpOnly cookies, AES-GCM cart jar, no client ids trusted, signed webhooks, redirect validation, bridge key over HTTPS only.
- **Concern:** an untracked file named `env` (no leading dot) exists at the reference root. It is **not** git-ignored: `.env*` does not match `env`, and `git check-ignore` confirms this. It uses the same key names as `.env.example` and may hold real credentials, so a future `git add .` would commit it. Values were not read. **Do not copy it.** The owner should rename it to `.env.local` (that change is the owner's to make; the reference is read-only for us).
- Every bridge call reaches WordPress from one server IP, so per-IP WordPress rate limits cannot distinguish customers. The reference solves this with storefront throttling plus per-email throttling. Keep both.

## 9. Recommended improvements for the new project

- Port only the core subset of the bridge (~1,500–2,000 lines instead of ~6,750).
- Prefer **native WooCommerce webhooks** (HMAC-SHA256 signed, built in) for revalidation before writing a custom webhook plugin; add a custom debounced sender only if native volume proves noisy.
- Keep one small site plugin only if business rules (tiered pack discounts, product meta like COA/batch) require it.
- Avoid tRPC/TanStack Query unless interactive server state grows; keep dependencies minimal.

## 10. Missing / unavailable information

- Live WordPress installed-plugin list, versions, settings: **Unknown** (not accessible, and production).
- Payment gateway configuration and which gateway actually processes payments: **Unknown**.
- Shipping zones, tax setup, email/SMTP setup on the live site: **Unknown**.
- Local Docker WordPress fixture (`tests/native-cart`) exists but was not run (read-only rule).
- PDFs in `docs/` (strategy and change briefs) were not read.
