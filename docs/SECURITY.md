# Security

## Findings (audit 2026-12-13)

| # | Severity | Finding | Recommendation | Status |
|---|---|---|---|---|
| S1 | **High** | `.local-data/spectrum.sqlite` (+ `-wal`, `-shm`) is committed to Git with 2 user rows (emails + bcrypt hashes) and 6 session rows | Untrack (`git rm --cached`), add `.local-data/` to `.gitignore`. Treat those accounts as exposed. History rewrite is optional and needs owner approval | **Fixed 2026-12-14** on branch `phase-3-backend-connection`: untracked, local file kept, `/.local-data/` ignored. Still present in earlier Git history (rewrite not done) |
| S2 | High | Cart prices and pack discounts computed in the browser (`CartContext.tsx`) | Move all pricing to WooCommerce (Phase 5) | Open (demo only, no orders created) |
| S3 | Medium | Local account API has no rate limiting or same-origin check | Replaced by bridge-backed auth with rate limiting (Phase 8) | Open |
| S4 | Medium | Local accounts in SQLite on Vercel (ephemeral) | Replace (Phase 8) | Open |
| S5 | Low | `next` `^15.2.3` in package.json (15.5.29 installed) | Pin a current patched 15.x in Phase 3; run `npm audit` | Open |
| S6 | Info | Reference root has an untracked, **not git-ignored** `env` file that may contain credentials | Owner should rename it in the reference repo; never copy it | Reported |

## Rules

- Secrets only in server env; never `NEXT_PUBLIC_*`; never in Git; `.env.example` holds placeholders only.
- All WordPress calls are server-to-server over HTTPS with timeouts.
- Cookies: HttpOnly + Secure + SameSite=Lax; sealed with AES-GCM; readable cookies authorize nothing.
- Never trust client-supplied prices, totals, customer ids or order ids.
- Mutations: same-origin check, Zod validation, size limits, rate limits.
- Redirects: only validated relative paths, or the configured WP origin.
- Webhooks: verify HMAC on the raw body (constant-time compare), size-limit, dedupe delivery ids.
- Logs: never passwords, tokens, keys, card data, full addresses or emails.
- Headers (Phase 10): CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`, HSTS.
- CORS: none needed (browser only talks to Next.js). WordPress REST CORS stays default; the bridge rejects calls without the key.
- Dependencies: `npm audit` at each phase; remove unused packages.
