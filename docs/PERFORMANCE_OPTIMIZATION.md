# Performance & Resource Optimization

## Server (WordPress) load rules

1. Browsing costs **zero** WordPress requests: static/ISR pages, one paginated catalogue read per revalidation, `_fields` narrowing, in-flight dedupe (concurrent renders share one read).
2. Webhook tag revalidation instead of short ISR windows; `revalidate: 3600` as safety net.
3. Cart: one request per user action. No bootstrap fan-out; no request for an empty cart (no cookie → nothing to read).
4. No polling. Refetch the cart on focus only if the readable count cookie changed.
5. Reads: 5 s timeout, ≤1 retry with backoff on 429/503. Writes: 10 s, never auto-retried. Never retry 5xx in loops.
6. Failed catalogue read: serve last good, log once.
7. Account `me`: memoised 60 s per credential.
8. No build-time fan-out. `generateStaticParams` uses the single catalogue read.
9. WordPress: minimal plugins, no custom cron, Action Scheduler only for Woo's own jobs, page cache excluding Store API/cart/checkout/account.

## Frontend findings (audit 2026-12-13)

| Finding | Impact | Phase 10 action |
|---|---|---|
| Animation libs: `framer-motion`, `gsap`, `aos`, `swiper`, `react-fast-marquee` | Large JS bundle | Measure with `@next/bundle-analyzer`; keep one animation lib, lazy-load sliders |
| 5 icon packages: `lucide-react`, `@remixicon/react`, `remixicon` (CSS font), `react-icons`, `@lordicon/react` (+ Lottie JSON in `public/icons`) | Bundle + font weight | Standardise on one (lucide), tree-shaken |
| `better-sqlite3`, `bcryptjs` | Native module, server weight | Removed with the local accounts (Phase 8) |
| Cart state in a global context re-rendered on every change | Re-renders | Keep the context small; derive counts |
| Product images in `public/` | — | `next/image` with sizes; WP images via `remotePatterns` |

## Expected resource impact

See `ARCHITECTURE.md` §4. No Redis/extra infrastructure unless profiling shows a need.

## Measuring

- `npm run build` output (route sizes, static vs dynamic).
- Vercel Analytics / Speed Insights (optional).
- WordPress: host PHP worker and slow log; WooCommerce → Status → Logs.
