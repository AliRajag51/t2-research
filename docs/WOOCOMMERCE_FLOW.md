# WooCommerce Flow (end to end)

Status: **Proposed** design. Current implementation is a client-only demo (see `PROJECT_OVERVIEW.md`).

## 1. Product publish → storefront

1. Owner creates/edits a product in **Products** and clicks Publish/Update.
2. WooCommerce fires a native webhook (`product.updated` etc.) → `POST /api/webhooks/woocommerce`.
3. Next.js verifies `X-WC-Webhook-Signature` (base64 HMAC-SHA256 of the raw body with the secret), dedupes by `X-WC-Webhook-Delivery-ID`, and calls `revalidateTag('catalog')` and `revalidateTag('product:<id>')`.
4. The next visitor triggers a fresh render. Pages read the catalogue through one cached, paginated Store API read (`_fields` narrowed).
5. Safety net: `revalidate: 3600` even if a webhook is lost. New product slugs render on demand (`dynamicParams = true`).

**Failures:** webhook fails, so Woo retries (and logs it), and ISR refreshes within an hour. WP down during a refresh, so the last good catalogue keeps serving.

## 2. Browse

Static/ISR pages and no WordPress request per page view. Search and filters run over the cached catalogue (server-side or client-side), never one request per keystroke. Displayed price and stock are informational; the cart is authoritative.

## 3. Cart (Store API)  _[Implemented 2026-12-14: `src/server/cart.ts`, cookie `t2_cart`; no Nonce needed when a Cart-Token is sent; an invalid token gets 401 before any change]_

| Action | Request | Notes |
|---|---|---|
| First add | `POST /wc/store/v1/cart/add-item` → response header `Cart-Token` | Token sealed into HttpOnly cookie `t2_cart` |
| Read | `GET /wc/store/v1/cart` | `no-store` |
| Update / remove | `POST cart/update-item`, `cart/remove-item` | |
| Coupon | `POST cart/apply-coupon`, `cart/remove-coupon` | Woo validates |
| Shipping estimate | `POST cart/update-customer`, `cart/select-shipping-rate` | Woo calculates |

WooCommerce returns totals in minor units (`totals.total_price`, `currency_minor_unit`). The UI **prints** them and never computes them. Stock/purchasability errors come back as Store API errors and are shown as messages. On login, the bridge merges guest and account carts.

**Failures:** 4xx is shown to the user, with no retry. 409/lost token: one rebuild attempt. 5xx/timeout: "Cart temporarily unavailable"; the cookie is kept and nothing is retried in a loop.

## 4. Checkout  _[Implemented 2026-12-14 (restored): the hosted handoff below. Checkout and the thank-you page are WooCommerce's own pages on WordPress, styled by NVM Headless Core. The on-site form tried earlier the same day was removed.]_

1. User clicks Checkout → `GET /api/checkout` (a link, not a fetch).
2. Server: rate-limit, read cart (must be non-empty per WooCommerce), mint a single-use 120 s code via bridge `POST /nvm/v1/handoff-code` (bridge key + Cart-Token + optional session).
3. `303` → `https://<wp>/checkout/?nvm handoff code=<code>`. The bridge redeems the code, attaches the WooCommerce session/cart (and logs the customer in if signed in), and removes the code.
4. WooCommerce checkout: billing/shipping fields, address validation, shipping methods, tax, coupons, payment method, order notes. **All validation and totals are server-side in WooCommerce.**
5. Gateway processes payment → order created **once** (Woo's checkout nonce + draft order + gateway idempotency). Status set by the gateway (`processing`, `on-hold`, `pending`, `failed`).
6. WooCommerce's thank-you page (on WordPress) shows the receipt. Its "Back to shop" link goes to `GET /api/cart/adopt?code=&to=`, which redeems the code, adopts WooCommerce's session or clears the cart cookie when the order was placed, and redirects to a storefront path.

**Duplicate prevention:** single-use codes; Woo's checkout nonce and `order_awaiting_payment` session reuse the same pending order on retries; the payment webhook (not the redirect) marks orders paid.

## 5. Payment outcomes

| Outcome | Woo status | What the customer sees | Stock |
|---|---|---|---|
| Success | `processing` (or `completed` for virtual) | Receipt + email | Reduced |
| Pending async (bank/redirect) | `pending` / `on-hold` | "Awaiting payment" | Held / reduced on on-hold |
| Declined | `failed` | Woo error on checkout, can retry | Restored |
| Abandoned | `pending` → `cancelled` after Hold stock minutes | — | Restored by Woo cron |
| Cancelled by user at gateway | `cancelled`/`pending` | Back to checkout with cart | Restored |
| Retry unpaid order | — | My Account → Orders → **Pay** (ownership checked by bridge) | — |
| Refund | `refunded` / partial | Refund email | Optional restock in admin |

## 6. Accounts

Registration/login/logout/password reset/details/addresses/orders go through the bridge (`nvm/v1/*`). It acts as the authenticated WordPress user and only ever returns that user's data (orders requested by id return 404 if not owned). Password reset emails are WordPress/WooCommerce emails with links to the storefront `/account/reset-password`.

## 7. Orders & emails

All orders appear in **WooCommerce → Orders** (HPOS). Stock adjustments, notes, refunds, status transitions and transactional emails are 100% native. Next.js never writes order data.

## 8. Backend unavailable

Catalogue keeps serving from cache. Cart/checkout/account return a friendly error, no loops, and log once. Checkout cannot start without a successful WooCommerce cart read (fails safe).
