# Payment Integration

Status: **NEEDS REVIEW — gateway not chosen.** Phase 7.

## Principles

- **Current (2026-12-14):** checkout form on the Next.js site, processed by WooCommerce's Store API checkout; only **Cash on delivery** is enabled. A card gateway added later must support WooCommerce's block/Store API checkout (its card field runs in the browser and hands WooCommerce a token; Next.js never sees card data).
- ~~Payments are processed by a WooCommerce gateway plugin on WordPress, on WooCommerce's checkout page (ADR-1).~~ Superseded.
- An order is marked paid **only** by the gateway's server-side confirmation (API response during `process_payment()` or a signed gateway webhook to WordPress). Never by a redirect or frontend response.
- No credentials in code or Git. Sandbox keys on local/staging, live keys only in production WordPress settings.

## Choosing a gateway

The product category (research peptides) is commonly classed as **high-risk** by mainstream processors. Stripe/PayPal/Square terms frequently exclude it, and accounts can be frozen. The owner must confirm the merchant account first. Then check:

| Question | Why |
|---|---|
| Does the merchant account explicitly approve this product category? | Account termination risk |
| Is there an official, maintained WooCommerce plugin? | Security + updates |
| Does it work on the native (classic or block) checkout page? | Required for ADR-1 (almost all do) |
| Does it support refunds from the WooCommerce order screen? | Native refund flow |
| Does it confirm payment by server-side API/webhook (signed)? | Never trust redirects |
| Does it have a sandbox? | Phase 11 testing |
| HPOS compatible? | WooCommerce → Status shows incompatible plugins |
| Does it leave Woo's unpaid-order cancellation intact? | The reference needed a repair mu-plugin for ByteNFT 1.0.21 |

The reference mentions NMI, Square and ByteNFT. These are **examples only**: their credentials and configuration must not be reused.

## Why not fully headless payment?

The Store API `POST /checkout` can create orders headlessly, but only gateways with Store API/Blocks payment support can process them, and redirect/3-D Secure flows still need a browser hop. Many high-risk gateways don't support it. Hosted checkout works with all of them. Revisit only if the chosen gateway documents headless support **and** there's a UX reason.

## Test plan (sandbox)

Success · decline · insufficient funds · 3-D Secure challenge (if supported) · user cancels at gateway · network drop after payment (webhook still completes order) · double-click Place order (one order) · retry failed order via My Account → Pay · full and partial refund from admin · stock restored on failure/cancel.
