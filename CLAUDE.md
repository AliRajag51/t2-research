# CLAUDE.md — T² Research headless store

Start every session by reading this file and `docs/PROJECT_STATUS.md`. Read other docs only when relevant to the task.

## Architecture (see docs/ARCHITECTURE.md)
- Next.js 15 App Router frontend (Vercel). WordPress + WooCommerce backend: a **fresh, independent** install.
- WooCommerce is the **source of truth** for products, prices, stock, cart arithmetic, coupons, shipping, tax, checkout, payments, orders, emails, refunds. Never build a second pricing/order system in Next.js. Money is printed, never computed.
- Catalogue + cart: WooCommerce Store API, server-side. Accounts, carts and checkout handoff: **NVM Headless Core 2.7.5**; product contract and update webhooks: **Elite Edge Commerce 0.14.0 in catalogue mode**. Both are copied unchanged from the reference (owner decision 2026-12-14) and live in `integrations/wordpress/`. Do not edit them; nothing Elite Edge-specific (promotions) may be switched on. Checkout and payment happen on WooCommerce's native checkout page (ADR-1).
- No GraphQL, tRPC, extra DBs, Redis, queues or auth providers without a written reason.

## Reference project (READ-ONLY)
`D:\custom headless projects\elite-edge-biotech`. Never modify it, install in it, or copy its credentials, products, customers, branding or its untracked `env` file. Never point this project at its backend. Findings are in `docs/REFERENCE_PROJECT_AUDIT.md`.

## Production safety (mandatory)
- Work locally or on an approved staging site only. Don't modify live WordPress, production DBs, payment settings, DNS or hosting. Don't deploy.
- **Never push to `main`** (Vercel builds production from it). Use feature branches and PRs.
- No deleting project files or destructive DB operations without explanation and approval.
- Before any production change, give: exact change, reason, impact, backup, steps, rollback. Then wait for approval.

## Code rules
- Strict TypeScript, Zod at every boundary, env via `src/env.ts`.
- WordPress calls are server-only (`server-only`), with timeouts. Reads get ≤1 bounded retry; mutations are never auto-retried. No polling, no fan-out, use `_fields`, cache public data with tags, keep customer/cart/checkout data `no-store`.
- Secrets never in `NEXT_PUBLIC_*` or Git. HttpOnly sealed cookies; never trust client prices or ids.
- Preserve the existing design unless integration requires a change. Minimal dependencies. Don't rewrite working code without a reason.

## Validation
Targeted `npm run typecheck` / `npm run lint` after changes; `npm run build` at integration checkpoints; tests for server logic. Report what was and wasn't verified.

## Tokens/resources
Don't rescan the repo. Skip `node_modules`, `.next`, `.git`, `.local-data`, lockfiles and media. Run one dev server at most. Don't reinstall dependencies needlessly.

## Docs (keep updated after each phase)
`docs/PROJECT_STATUS.md` (progress), `docs/CHANGELOG.md` (every meaningful change), `docs/IMPLEMENTATION_PLAN.md` (phases), plus ARCHITECTURE, WOOCOMMERCE_FLOW, API_DOCUMENTATION, AUTHENTICATION, PAYMENT_INTEGRATION, SECURITY, PERFORMANCE_OPTIMIZATION, WORDPRESS_SETUP, ENVIRONMENT_SETUP, TESTING_CHECKLIST, DEPLOYMENT_GUIDE, BACKUP_AND_ROLLBACK, PLUGIN_AUDIT, REFERENCE_PROJECT_AUDIT, PROJECT_OVERVIEW. Mark content as implemented, proposed, or unverified.

## Owner context
The owner is learning this architecture. For any manual step, say what, why, where (exact dashboard path/file), the command, whether it affects local/staging/production, and how to verify it.
