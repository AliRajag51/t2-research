# WordPress + WooCommerce Setup (fresh backend)

Status: **Instructions for Phase 2. Not performed yet.** Do every step on a **local or staging** site first. Each step says where it happens.

> Never point this storefront at the Elite Edge backend, and never reuse its keys, products or customers.

## 0. Choose where WordPress runs

| Option | Use for | Notes |
|---|---|---|
| **LocalWP** (localwp.com, free) | Local development | One click; gives `http://t2-backend.local` |
| Managed WP host with a staging feature | Staging + production | Needs PHP 8.1+, MySQL 8 / MariaDB 10.6+ (InnoDB), HTTPS, SSH/WP-CLI ideal |

Recommended domain layout for production: storefront `https://<domain>`, WordPress `https://shop.<domain>` (or `checkout.<domain>`). The checkout page lives on WordPress.

## 1. Install WordPress (local/staging)

1. Create the site (LocalWP → **+ Create a new site**, or your host's installer).
2. Admin username: not `admin`. Use a strong password and the store email.
3. **Settings → General**: Site Title, Timezone, and set "WordPress Address" and "Site Address" to the WP domain.
4. **Settings → Permalinks** → **Post name** → Save. *(Required: the REST API needs pretty permalinks.)*
5. Verify: open `https://<wp>/wp-json/` and you should see JSON.

## 2. Install WooCommerce

1. **Plugins → Add New** → search "WooCommerce" → Install → Activate.
2. Skip or complete the setup wizard (store address, currency USD, product types: physical).
3. **WooCommerce → Settings → Advanced → Features**: confirm **High-Performance Order Storage (HPOS)** is enabled (default on new installs).
4. Verify: `https://<wp>/wp-json/wc/store/v1/products` returns `[]`.

## 3. Theme

**Appearance → Themes**: keep the default block theme (e.g. Twenty Twenty-Five). Delete unused themes and the sample plugins (Hello Dolly, Akismet if unused).

## 4. Required plugins (minimum stack, see `PLUGIN_AUDIT.md`)

| Plugin | When | Where |
|---|---|---|
| WooCommerce | Now | Plugins |
| SMTP plugin (FluentSMTP or WP Mail SMTP) | Now | Plugins |
| Payment gateway | Phase 7, after the owner chooses | Plugins |
| `NVM Headless Core (`nvm-headless-bridge`)` | Phase 3 (built in this repo under `integrations/wordpress/`) | Plugins → Add New → Upload |

Do not install anything else without a documented reason.

## 5. Store settings

| Setting | Location | Value |
|---|---|---|
| Store address, currency | WooCommerce → Settings → General | Your business address; USD; selling/shipping locations (e.g. "Specific countries: United States") |
| Taxes on/off | WooCommerce → Settings → General → "Enable tax rates and calculations" | Per your accountant (see §8) |
| Coupons | WooCommerce → Settings → General → "Enable the use of coupon codes" | On |
| Measurements, reviews | WooCommerce → Settings → Products → General | As needed |
| Inventory | WooCommerce → Settings → Products → Inventory | **Manage stock: on**, **Hold stock: 60 minutes**, low/out-of-stock notifications on, "Hide out of stock items": your choice |

## 6. Accounts & privacy

**WooCommerce → Settings → Accounts & Privacy**:
- Guest checkout: **owner decision** (the brief requires guest checkout support; the reference disables it).
- "Allow customers to create an account during checkout": On.
- "On My Account page": On.
- "When creating an account, send the new user a link to set their password": On (avoids emailing passwords).
- Personal data retention: set per your privacy policy.

**Settings → General → Membership**: "Anyone can register" can stay **off**. Registration from the storefront goes through WooCommerce/bridge, not `wp-login.php`.

## 7. Shipping

**WooCommerce → Settings → Shipping → Add zone**:
1. Zone "United States" → Region: United States.
2. Add **Flat rate** (e.g. $10.00) and **Free shipping** ("Requires a minimum order amount" $150) to match the current storefront copy. Confirm the amounts with the owner.
3. **Shipping → Shipping options**: "Hide shipping costs until an address is entered": your choice.

## 8. Tax

If enabled: **WooCommerce → Settings → Tax** → "Prices entered with tax": No (US typical), "Calculate tax based on": Customer shipping address, then add rates under **Standard rates**. US sales tax obligations vary by state; get this confirmed by an accountant. Automated tax services are optional and should only be added if needed.

## 9. Payments (Phase 7)

**WooCommerce → Settings → Payments**. Install the chosen gateway in **test/sandbox mode** with sandbox keys. Never paste live keys on local/staging. See `PAYMENT_INTEGRATION.md`.

## 10. Emails & SMTP

1. Configure the SMTP plugin with a transactional provider (e.g. Brevo, Postmark, Amazon SES, Mailgun). Settings live in the plugin's menu. Prefer storing the password as a constant in `wp-config.php` if the plugin supports it.
2. Add SPF, DKIM and DMARC DNS records for the sending domain (production; the owner does DNS).
3. **WooCommerce → Settings → Emails**: enable New order (admin), Processing, Completed, Failed, Cancelled, Refunded, Customer new account, Reset password. Set the "From" name/address.
4. Verify with the SMTP plugin's "Send test email".

## 11. API configuration

- **Store API**: works out of the box (no key) for catalogue reads and carts.
- **REST API keys** (server-side only, only if needed): **WooCommerce → Settings → Advanced → REST API → Add key**. Description "Next.js server", User: a dedicated shop-manager user, Permissions: **Read** unless a write is required. Put these in the storefront's server env (`WOOCOMMERCE_CONSUMER_KEY/SECRET`) and never in `NEXT_PUBLIC_*`.
- **Bridge key**: generated in the bridge plugin's settings (Phase 3) → storefront env `NVM_BRIDGE_KEY`.

## 12. Webhooks (cache revalidation)

**WooCommerce → Settings → Advanced → Webhooks → Add webhook**, one each for `Product created`, `Product updated`, `Product deleted` (later also `Product restored` if used):
- Status: Active
- Delivery URL: `https://<storefront>/api/webhooks/woocommerce`
- Secret: a long random string → storefront env `WOOCOMMERCE_WEBHOOK_SECRET`
- API version: WP REST API Integration v3

Verify: save a product, then check **Webhooks → (webhook) → Logs** (delivery shows HTTP 200) and that the storefront page updated.

## 13. Frontend connection

**Staging values (implemented 2026-12-14):** WP Admin → WooCommerce → Headless Core (NVM Headless Core): Frontend URL `http://localhost:3000` for local testing; change it to the Vercel Preview/production origin before testing those. Page paths (option `nvm_bridge_paths`): product `/products/{slug}`, contact `/contact`, legal_shipping `/shipping-policy`. WooCommerce → Settings → Site visibility: Live. WooCommerce → Settings → Payments: Check payments enabled for testing only.

Fill the storefront `.env.local` (see `ENVIRONMENT_SETUP.md`): `WOOCOMMERCE_URL`, `NVM_BRIDGE_KEY`, `WOOCOMMERCE_WEBHOOK_SECRET`, `CART_SESSION_KEY`, `SITE_URL`. Restart `npm run dev`.

## 14. Security configuration

- Keep WP, WooCommerce and plugins updated; remove unused plugins and themes.
- Strong admin passwords + 2FA (e.g. a 2FA plugin, or the host's).
- `wp-config.php`: `define('DISALLOW_FILE_EDIT', true);`, and `define('WP_DEBUG', false);` in production.
- Disable XML-RPC if unused (host rule or plugin).
- Page cache (host/LiteSpeed/Cloudflare) **must exclude**: `/wp-json/*`, `/cart*`, `/checkout*`, `/my-account*`, and requests carrying `woocommerce_*` / `wp_woocommerce_session_*` cookies.
- Daily backups (database + `wp-content`) with off-site copies. See `BACKUP_AND_ROLLBACK.md`.

## 15. Products (you, manually)

**Products → Add New**: name, description, price, SKU, stock, categories, tags, images and gallery. For variable products: **Product data → Variable product → Attributes** (e.g. "Strength", tick "Used for variations") → **Variations → Generate variations** → set price/stock/SKU/image per variation. Publish, and the webhook updates the storefront.
