# Environment Setup

## Local development (Windows + VS Code)

Requirements: Node 20+ (Node 24.21 detected), npm 10, Git. For the backend: LocalWP (see `WORDPRESS_SETUP.md`).

```powershell
cd "d:\custom headless projects\t2-research-bice"
npm install
Copy-Item .env.example .env.local   # then fill in values
npm run dev                          # http://localhost:3000
npm run typecheck
npm run lint
```

## Variables

Current `src/env.ts` validates only `NODE_ENV`. Planned server-only variables (added in Phase 3 together with their Zod schema). See `.env.example`.

| Variable | Scope | Phase | Purpose |
|---|---|---|---|
| `WOOCOMMERCE_URL` | server | 3 | WP base URL (HTTPS in staging/prod) |
| `NVM_BRIDGE_KEY` | server, **secret** | 3 | Bridge plugin key |
| `CART_SESSION_KEY` | server, **secret** | 5 | 32-byte base64 key sealing cart/session cookies |
| `WOOCOMMERCE_WEBHOOK_SECRET` | server, **secret** | 4 | Woo webhook HMAC secret |
| `WOOCOMMERCE_CONSUMER_KEY` / `_SECRET` | server, **secret**, optional | 4+ | wc/v3 read access, only if needed |
| `WOOCOMMERCE_API_TIMEOUT_MS` | server, optional | 3 | Default 5000 |
| `SITE_URL` | server | 3 | Canonical storefront URL |
| `NEXT_PUBLIC_SITE_URL` | public | existing | Metadata base |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_LOCATION`, `NEXT_PUBLIC_CONTACT_WHATSAPP`, `NEXT_PUBLIC_NEWSLETTER_EMAIL` | public | existing | Display only, no secrets |

Rules: secrets are **never** prefixed `NEXT_PUBLIC_`. `.env`, `.env*.local` are git-ignored. Generate keys with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Environments

| Env | Frontend | Backend | Payment |
|---|---|---|---|
| Local | `npm run dev` | LocalWP | Sandbox |
| Staging | Vercel Preview | Staging WP | Sandbox |
| Production | Vercel Production | Production WP | Live (owner configures) |

Vercel: **Project → Settings → Environment Variables**, set per environment (Production / Preview / Development). Production values are set by the owner.
