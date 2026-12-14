# Deployment Guide

Status: **Draft (Phase 12).** No deployment is performed without the owner's explicit approval.

## Current setup (observed)

- Frontend appears to deploy to Vercel (fallback URL `t2-research-bice.vercel.app`; a commit mentions "Vercel build"). Vercel likely builds every push to `main`, so **never push directly to `main`**. Use feature branches and pull requests.
- No backend yet.

## Branch workflow

```powershell
git checkout -b phase-3-backend-connection
# ... work ...
git push -u origin phase-3-backend-connection   # creates a Vercel Preview, not production
```

Merge to `main` only after review and owner approval.

## Production launch checklist (Phase 12)

1. Staging passes `TESTING_CHECKLIST.md` completely.
2. Production WP: fresh install, minimum plugins, HTTPS, SMTP with SPF/DKIM/DMARC, backups verified.
3. Live gateway keys entered **by the owner** in WP; one real low-value test order, then refunded.
4. Webhooks point to the production storefront URL, with a new secret.
5. Vercel production env vars set (new production secrets, never staging ones).
6. DNS (owner): storefront domain → Vercel; `shop.` subdomain → WP host.
7. Bridge plugin settings: storefront URL = production domain.
8. Post-launch: watch Woo webhook logs, order flow and email delivery for 48 h.

For each production change, provide: exact change, reason, impact, backup, steps, rollback (see `BACKUP_AND_ROLLBACK.md`).
