# Authentication

## Current state [Implemented — to be replaced]

`src/lib/local-account.ts` + `src/app/api/account/[action]/route.ts`: users, sessions, addresses and orders in local SQLite (`.local-data/spectrum.sqlite`), bcrypt (cost 12) hashes, HttpOnly cookie `spectrum_session` (14 days, SameSite=Lax, Secure in prod). Password reset links are only printed to the dev terminal.

Problems:
1. Separate customer database (violates "WordPress users are the source of truth").
2. Vercel's filesystem is ephemeral/read-only, so accounts don't persist in production.
3. The DB file (2 users, 6 sessions) **is committed to Git**.
4. No rate limiting on login/register/forgot.
5. No same-origin check on POSTs (SameSite=Lax mitigates most CSRF, not all).
6. Orders table is never populated; no link to WooCommerce orders.

## Target design [Proposed]

- **Identity:** WordPress users + WooCommerce customer records.
- **Transport:** Next.js server → `NVM Headless Core (`nvm-headless-bridge`)` (`nvm/v1/signin` …) with the bridge key. The bridge returns a WordPress credential (the reference uses an opaque, revocable token validated by WordPress on every call).
- **Session cookie:** `t2_session`, HttpOnly, Secure, SameSite=Lax, path `/`, sealed (AES-GCM with `CART_SESSION_KEY`). The browser never sees the raw credential. A readable `t2_name` cookie is display-only.
- **Authorization:** every account call passes only the session. The bridge resolves the user, never trusting a client-supplied customer id or order id (foreign order, so 404).
- **Rate limiting:** storefront per-IP sliding window on signin/register/lost-password, plus WordPress per-email throttle (both needed; all bridge calls come from one server IP).
- **Password reset:** WooCommerce's own email; the reset link points to storefront `/account/reset-password?key=…&login=…`; the bridge validates via `check_password_reset_key`.
- **Logout:** bridge revokes the token; the cookie is cleared; the cart cookie is detached from the owner (shared-browser safety).
- **Cart merge:** on sign-in the guest Cart-Token is merged into the account's persistent cart by the bridge.
- **Checkout:** the handoff code also carries the session, so the customer is signed in on the WooCommerce checkout page.

## Migration (Phase 8, needs approval)

Remove `better-sqlite3`, `bcryptjs`, `src/lib/local-account.ts`; rewrite the route handler against the bridge; untrack `.local-data/` and add it to `.gitignore`. The 2 local users are demo data and are not migrated.
