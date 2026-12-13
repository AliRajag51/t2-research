# Backup & Rollback

## Backups

| What | How | When |
|---|---|---|
| WordPress DB + `wp-content` | Host daily backups + off-site copy (or a backup plugin to cloud storage) | Daily; plus manually before any plugin/settings change |
| `wp-config.php` | Secure copy outside the web root | On change |
| Frontend | Git (every deploy = a commit); Vercel keeps previous deployments | Automatic |
| Env vars | Owner's password manager | On change |

Test a restore on staging at least once before launch.

## Rollback procedures

- **Frontend:** Vercel → Deployments → previous deployment → **Promote to Production** (instant). Or revert the PR on `main`.
- **Bridge/commerce plugin:** deactivate (Plugins); restore the previous ZIP version. The plugins create no custom tables, so deactivation is clean. *(Keep it that way.)*
- **WooCommerce/WP update:** restore from the pre-update backup on staging first; on production only with approval.
- **Settings change:** record before/after values in `CHANGELOG.md` so they can be reverted by hand.
- **Payment gateway:** switch the gateway to disabled; the store keeps browsing and cart; checkout shows remaining methods.

Never roll back the database on a live store without considering orders placed since the backup. Prefer forward fixes.
