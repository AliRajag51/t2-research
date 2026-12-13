# T² Research Labs — Headless Storefront

Next.js storefront for a headless WooCommerce store. **WordPress + WooCommerce is the source of truth** for products, prices, stock, cart, checkout, orders, customers and payments. Next.js renders the UI and talks to WordPress server-side only.

> **Status:** Phase 1 complete (audit + docs). The catalogue, cart, checkout and accounts are still demo implementations, and no WordPress backend is connected yet. See [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · T3 Env + Zod

## Getting started

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev        # http://localhost:3000
```

| Command | What |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm run start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run format:write` | Prettier |

## Documentation

| Doc | Purpose |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Rules for AI-assisted development sessions |
| [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) | What exists today |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Target architecture and decisions |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Phases |
| [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) | Progress and blockers |
| [docs/WORDPRESS_SETUP.md](docs/WORDPRESS_SETUP.md) | Setting up the WordPress backend |
| [docs/](docs/) | Everything else (flow, API, auth, payments, security, testing, deployment) |

## Deployment

Hosted on Vercel. Work on feature branches. `main` is production. See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md).
