<?php
/**
 * Plugin Name:       Elite Edge Commerce
 * Description:       The site half of the headless split: everything about this shop's product contract that NVM Headless Core must not know. Publishes the `extensions.ee` product contract the storefront reads its catalogue from, and sends the signed webhook that tells the storefront a product changed.
 * Version:           0.14.0
 * Requires at least: 6.4
 * Requires PHP:      8.0
 * Text Domain:       elite-edge-commerce
 *
 * NVM Headless Core owns transport, auth, cart recovery, handoff and redirect
 * policy, and is shared across storefronts. Anything Elite Edge-specific about
 * products, pricing or WooCommerce behaviour lives here.
 *
 * 0.1.0 carries two modules, each in includes/ and each described in
 * docs/integration-contract.md of the storefront repository:
 *
 * - class-ee-product-contract.php publishes `extensions.ee` on Store API
 *   products: the storefront key and every variation's label, attributes,
 *   sku, price and stock, so the storefront reads the whole catalogue in one
 *   anonymous request per page and never asks per variation.
 * - class-ee-storefront-revalidation.php POSTs a signed `ee.product` webhook
 *   to the storefront when a product changes, collapsed to one delivery per
 *   product per ten seconds, and adds `wp ee-commerce refresh` for a manual
 *   or bulk push.
 *
 * 0.3.0 applies 10% off 3–4 vials, 15% off 5+ vials, and one storage box
 * for $400 USD of peptides after discounts, calculated by WooCommerce.
 *
 * 0.4.0 adds the Sale Challenge leaderboard (WooCommerce -> Sale Challenge):
 * read-only standings from AffiliateWP's accepted referrals in a sale window,
 * for the team, with a CSV export. Admin only; nothing on the storefront.
 *
 * 0.5.0 makes `extensions.ee` complete, so the storefront's catalogue is one
 * request per hundred products with no `wc/v3` read at all: each variation
 * now carries its image and certificate (`coa_url`), the product carries its
 * own certificate, and `in_stock` is stock alone, no longer folded with the
 * per-visitor `is_purchasable()` that marked every variation sold out on an
 * anonymous read. The revalidation module adds three family topics,
 * `ee.reviews`, `ee.content` and `ee.catalog`, each collapsed to one delivery
 * per thirty seconds, and the bulk refresh becomes one `ee.catalog` delivery
 * instead of one per product. Deploy a storefront that knows these topics
 * first; an older one acknowledges and ignores them.
 *
 * 0.6.0 adds a catalogue-only mode and makes the product contract say when
 * it is complete. `EE_COMMERCE_MODE` in wp-config.php (or the
 * `ee_commerce_mode` option) set to `catalogue` boots the product contract
 * and the revalidation webhooks only: the pack offers, the storage-box gift
 * and the Sale Challenge are not loaded, so no cart, totals, checkout or
 * order hook is registered and no offer is advertised. Unset, the plugin
 * boots everything, as 0.5.0 did. `extensions.ee` gains `projection: 1` on
 * every product whose projection was built completely. The storefront skips
 * its fallback reads for any product whose extension is complete, marked or
 * not (a whole unmarked 0.5.0 object qualifies), falls back for an unmarked
 * incomplete one, and fails the read for one that carries the marker and is
 * not complete. Webhooks now leave on the trailing edge of their window, so
 * a delivery always follows the last change it covers, and nothing is
 * queued until both the storefront URL and the secret are set. Configure the
 * mode before activating; 0.5.0 and older ignore it, so never roll a
 * catalogue-only site back by installing them (deactivate instead).
 *
 * 0.9.0 adds per-product FAQs: a "Storefront FAQs" box on the product screen
 * (class-ee-product-faqs.php, admin only, both modes) saves plain-text
 * question and answer pairs to `_ee_product_faqs`, and `extensions.ee.faqs`
 * publishes them, `[]` when there are none. The storefront prints them under
 * the product's reviews, after screening them. No cart, totals, checkout or
 * order hook is added.
 *
 * 0.14.0 excludes wholesale customers (role `wholesale_customer`, filterable
 * as `ee_offer_excluded_roles`) from both full-mode offers, at the owner's
 * request: no free vials and no free storage box. The customer is the
 * signed-in user, or the owner of the Store API cart session the storefront
 * uses. No hook is added; both offers' existing eligibility checks gain the
 * condition, so their gift lines are removed and never priced at $0.
 *
 * 0.13.0 puts the blog's compliance decision in WordPress
 * (includes/class-ee-post-compliance.php): a "Storefront compliance" box on
 * the post screen lists the wording the storefront's check flags, with a
 * "Compliance reviewed" tick (`_ee_compliance_reviewed`, published on
 * `wp/v2/posts`) that lets a flagged post be shown; a "Storefront" column in
 * the Posts list says whether each post is shown or hidden. No cart, totals,
 * checkout or order hook is added.
 *
 * 0.12.1 keeps the free storage box through WooCommerce's session reload:
 * WooCommerce re-checked the saved box before the rest of the cart was back,
 * saw $0 and removed it with "can no longer be purchased" before the totals
 * added it again. The box this plugin added now passes that check, and the
 * totals check still removes it from a cart under $400. No hook changes how
 * an order is made.
 *
 * 0.12.0 adds the product page's research details (SEO Dev Spec D10, Nov
 * 2026): a "Storefront research details" box on the product screen
 * (class-ee-product-research.php, admin only, both modes) saves CAS number,
 * sequence, molecular formula and weight, storage and handling, the current
 * batch and its test date, and related blog posts to `_ee_product_research`;
 * `extensions.ee.research` publishes them (related posts as published
 * slugs), and `extensions.ee.modified` publishes when the product last
 * changed, for the storefront's sitemap. No cart, totals, checkout or order
 * hook is added.
 *
 * 0.11.2 fixes the free storage box: it counted only the "peptides"
 * category, which the October 2026 catalogue split removed, so no cart ever
 * qualified - and an old WPCode snippet adding the same box then hit
 * "this product cannot be purchased" at checkout. Every product now counts
 * except apparel; still $400 after discounts. No hook is added or removed.
 *
 * 0.11.0 changes the full-mode pack offer to the owner's "buy more, get more
 * free" (contract `pack_offer: "v3"`): 2 paid vials of one variation earn 1
 * free, 5 earn 2, 10 earn 3, as the existing zero-priced gift line; no
 * percentage discount, and apparel never qualifies. No hook is added or
 * removed; catalogue mode is unchanged. 0.11.1 also excludes nasal sprays
 * from the offer, at the owner's request.
 *
 * 0.10.0 merges the two lines that were installed separately: 0.9.0's FAQs
 * and 0.8.3's failure-evidence adapter (shared with NVM Headless Core 2.6.3).
 * It also stops defining the shared observer while it is included: NVM
 * Headless Core owns it, and this plugin's identical copy is loaded on
 * `plugins_loaded` only when no plugin defined it (observer protocol 2).
 */

defined( 'ABSPATH' ) || exit;

final class EE_Commerce {

	const VERSION        = '0.14.0';
	const OPTION_MODE    = 'ee_commerce_mode';
	const MODE_FULL      = 'full';
	const MODE_CATALOGUE = 'catalogue';

	/**
	 * `full` or `catalogue`. The constant beats the option, as the storefront
	 * URL and secret do, so a copied database cannot switch promotions on.
	 *
	 * Nothing configured is `full`, 0.5.0's behaviour. Only `full` itself is
	 * full: `catalogue`, `catalog`, and anything else configured but not
	 * understood (an empty value, a typo) is catalogue, the mode that cannot
	 * change a cart.
	 */
	public static function mode(): string {
		$raw = defined( 'EE_COMMERCE_MODE' )
			? constant( 'EE_COMMERCE_MODE' )
			: get_option( self::OPTION_MODE, self::MODE_FULL );
		$raw = is_scalar( $raw ) ? strtolower( trim( (string) $raw ) ) : '';

		return self::MODE_FULL === $raw ? self::MODE_FULL : self::MODE_CATALOGUE;
	}

	/** Where the mode comes from, for the settings screen. */
	public static function mode_from_constant(): bool {
		return defined( 'EE_COMMERCE_MODE' );
	}

	public static function boot(): void {
		$full = self::MODE_FULL === self::mode();
		// NVM Headless Core owns the shared observer; this plugin's copy is a
		// late fallback, resolved once every plugin is included (contract
		// section 13, observer ownership).
		require_once __DIR__ . '/includes/class-ee-observation.php';
		if ( did_action( 'plugins_loaded' ) ) {
			EE_Observation::resolve();
		} else {
			add_action( 'plugins_loaded', array( 'EE_Observation', 'resolve' ), PHP_INT_MIN );
		}
		// Passive lifecycle evidence is independent of promotion activation.
		require_once __DIR__ . '/includes/class-ee-customer-observation.php';
		EE_Customer_Observation::boot();

		// Catalogue mode still loads no promotion rules or cart/totals modifiers.
		if ( $full ) {
			require_once __DIR__ . '/includes/class-ee-storage-gift.php';
			EE_Storage_Gift::boot();
			require_once __DIR__ . '/includes/class-ee-pack-offers.php';
			EE_Pack_Offers::boot();
		}
		require_once __DIR__ . '/includes/class-ee-product-categories.php';
		EE_Product_Categories::boot();

		require_once __DIR__ . '/includes/class-ee-product-contract.php';
		EE_Product_Contract::boot( $full );
		// The product screen's "Storefront FAQs" box: admin only, in either mode.
		if ( is_admin() ) {
			require_once __DIR__ . '/includes/class-ee-product-faqs.php';
			EE_Product_Faqs::boot();
			// The "Storefront research details" box, the same way (0.12.0).
			require_once __DIR__ . '/includes/class-ee-product-research.php';
			EE_Product_Research::boot();
		}

		// The blog post screen's "Storefront compliance" box and the meta the
		// storefront reads (0.13.0). The meta is registered on every request.
		require_once __DIR__ . '/includes/class-ee-post-compliance.php';
		EE_Post_Compliance::boot();

		require_once __DIR__ . '/includes/class-ee-storefront-revalidation.php';
		EE_Storefront_Revalidation::boot();

		if ( $full ) {
			require_once __DIR__ . '/includes/class-ee-sale-challenge.php';
			EE_Sale_Challenge::boot();
		}

		// NVM Headless Core reports the site plugin's version at /nvm/v1/health
		// through this filter; it does not know this class by name.
		add_filter(
			'nvm_bridge_site_plugin_version',
			static function () {
				return self::VERSION;
			}
		);
	}
}

EE_Commerce::boot();
