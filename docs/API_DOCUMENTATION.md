# API Documentation

Status legend: **[Implemented]** · **[Proposed]**

## 1. Storefront endpoints (Next.js)

| Endpoint | Method | Status | Purpose | Cache |
|---|---|---|---|---|
| `/api/account/[action]` | GET `me`; POST `register`, `login`, `forgot`, `reset`, `logout`, `details`, `password`, `address-save`, `address-delete` | **[Implemented, to be replaced]** local SQLite | Demo accounts | no-store |
| `/api/cart` | GET / DELETE | [Implemented] | GET: current WooCommerce cart (no cookie → empty cart, no WP call). DELETE: empty the cart. Reply `{ ok, cart }` with items, subtotal, discount, shipping (null until known), tax, total — all from WooCommerce | private, no-store |
| `/api/cart/items` | POST / PATCH / DELETE | [Implemented] | POST `{ id, quantity 1–99 }` (variation id, or product id for simple products); PATCH `{ key, quantity 0–99 }` (0 removes); DELETE `{ key }`. Same-origin required (403), JSON ≤ 4 KB, Zod-validated (400); WooCommerce errors passed through as plain text | private, no-store |
| `/api/cart/coupon` | POST / DELETE | [Proposed] | apply / remove coupon | no-store |
| `/api/cart/shipping` | POST | [Proposed] | update address, select rate | no-store |
| `/api/checkout` | GET (link) | [Implemented] | Checks the WooCommerce cart has items, mints NVM Headless Core's single-use code (`handoff-code`) and 303-redirects to WooCommerce's checkout on WordPress (host pinned to WOOCOMMERCE_URL). Failure → `/cart?notice=empty\|unavailable`. `/checkout` redirects here (next.config.ts). | private, no-store |
| `/api/cart/adopt` | GET (link) | [Implemented] | Return from WordPress: `?code=&to=`; redeems the code (`redeem-code`), adopts WooCommerce's session or forgets the ordered cart, 303 to a storefront path only (default `/shop`). | private, no-store |
| `/api/track-order` | POST | [Implemented] | `{ orderNumber, email }` → Core `track-order`; reply `{ ok, order: { number, date, status, statusLabel, total, currency, items } }` or `{ ok:false, notFound:true }` (404, same for unknown number and wrong email). Same-origin, Zod, 10 lookups per visitor per 10 min (429) | private, no-store |
| `/api/account/*` | — | [Proposed] | Same surface as today, backed by bridge | no-store |
| `/api/webhooks/woocommerce` | POST | [Implemented] | Catalogue webhook receiver: verifies `x-wc-webhook-signature` (base64 HMAC-SHA256 of raw body, `WOOCOMMERCE_WEBHOOK_SECRET`), ≤ 1 MB, dedupes `x-wc-webhook-delivery-id`; `ee.product`/`ee.catalog`/`product.*` → `revalidateTag("catalog")` (200), other topics 204, unsigned save-ping 200, bad signature 401, 503 if no secret | private, no-store |

All mutating endpoints: same-origin check (`Origin`/`Sec-Fetch-Site`), Zod-validated body, rate-limited, `Cache-Control: private, no-store`.

## 2. WooCommerce Store API (used server-side)

Base `https://<wp>/wp-json/wc/store/v1`.

| Endpoint | Use |
|---|---|
| `GET /products?per_page=100&page=N&_fields=...` | Catalogue (paginated) |
| `GET /products/{id}` | Single product / variation |
| `GET /products/categories`, `/products/tags`, `/products/attributes` | Taxonomies, filters |
| `GET /cart`, `POST /cart/add-item`, `/cart/update-item`, `/cart/remove-item`, `/cart/apply-coupon`, `/cart/remove-coupon`, `/cart/update-customer`, `/cart/select-shipping-rate` | Cart (requires `Cart-Token` header after first write) |
| `POST /checkout` | **Not used** under ADR-1 (only if a fully headless gateway is chosen later) |

## 3. WooCommerce REST v3 (server-side only, consumer keys)

Only where the Store API lacks data (e.g. country/state lists, order pay URL fallback). Read-only key preferred.

## 4. NVM Headless Core 2.7.5 (`nvm/v1`) — installed unchanged from the reference

Every call: HTTPS only, header `x-nvm-bridge-key`, called by the Next.js server only.

| Route | Purpose |
|---|---|
| `POST signin`, `register`, `logout`, `lost-password`, `reset-password` | Auth (WP throttles per email) |
| `POST me`, `me/update`, `me/password`, `me/addresses`, `me/address`, `me/orders`, `me/order` | Customer-scoped data; credential from the session cookie |
| `POST handoff-code`, `redeem-code` | Single-use checkout/return codes |
| `POST health` | Operator diagnostics (used by `/api/integration-health`) |

## 5. Webhooks

| Source | Topic | Target | Verification |
|---|---|---|---|
| WooCommerce native | `product.created/updated/deleted` | `/api/webhooks/woocommerce` | `X-WC-Webhook-Signature` = base64(HMAC-SHA256(raw body, secret)); dedupe `X-WC-Webhook-Delivery-ID`; body ≤ 1 MB |
| Payment gateway | gateway-specific | **WordPress** (gateway plugin endpoint), never Next.js | Gateway's own signature |
