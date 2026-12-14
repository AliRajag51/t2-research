# Testing Checklist

Run against **local or staging only**, with test products, test users and sandbox payments. Tick per environment.

## Automated (per phase)
- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] Unit tests for server modules (webhook HMAC, cookie sealing, redirect guards, mapping) — framework to add in Phase 3 (`node:test`, no new deps)
- [ ] `npm run build` at integration checkpoints

## Catalogue
- [ ] Simple, variable (variation price/stock/image/SKU), sale price, out of stock, hidden/private, draft products
- [ ] Categories, tags, search, filters, related products
- [ ] Create/edit/delete product → storefront updates via webhook (check Woo webhook log = 200)
- [ ] WP stopped → catalogue still serves

## Cart
- [ ] Add/update/remove, variations, quantity > stock refused by Woo
- [ ] Guest cart persists across reloads; logged-in cart persists across devices
- [ ] Guest cart merges on login; logout detaches the cart
- [ ] Coupon valid/invalid/expired/usage-limited
- [ ] Shipping estimate, free-shipping threshold, tax per address
- [ ] Totals equal WooCommerce cart totals (no client maths)

## Checkout & payment (sandbox)
- [ ] Guest and registered checkout
- [ ] Address validation errors, shipping method choice, order notes
- [ ] Success → `processing`, email sent, stock reduced
- [ ] Decline → `failed`, retry works; cancel at gateway; abandoned → cancelled after hold time, stock restored
- [ ] Double-submit creates one order; browser closed after payment → order still completed by gateway webhook
- [ ] Price tampering (edited request) has no effect
- [ ] Refund (full/partial) from admin, refund email

## Accounts
- [ ] Register, login, logout, wrong password, rate limit triggers
- [ ] Forgot/reset password email + link
- [ ] Order history/details only for own orders (foreign id → 404)
- [ ] Update details, addresses, password

## Emails
- [ ] New order (admin), processing, completed, failed, cancelled, refunded, new account, password reset delivered (check spam / SPF/DKIM)

## Security & performance
- [ ] No secrets in client bundle (`grep` build output for key names)
- [ ] Cart/account responses `private, no-store`
- [ ] Webhook with bad signature → 401
- [ ] Lighthouse on home/shop/product; bundle size recorded
