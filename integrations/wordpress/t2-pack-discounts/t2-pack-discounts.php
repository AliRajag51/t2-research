<?php
/**
 * Plugin Name:       T2 Pack Discounts
 * Description:       Bundle & Save for T2 Research Labs: 2 vials 5% off, 3–4 vials 10%, 5–9 vials 15%, 10+ vials 20%, per cart line (one strength of one product). WooCommerce calculates and charges it; the storefront only previews it.
 * Version:           1.1.0
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  woocommerce
 * Author:            T2 Research Labs
 * License:           GPL-2.0-or-later
 * Text Domain:       t2-pack-discounts
 *
 * How it works: on every cart total calculation (storefront Store API cart,
 * WooCommerce checkout, order creation) each line's unit price is set to the
 * product's current price minus its tier discount, in whole cents. The same
 * tiers and rounding live in the storefront's src/data/product-detail-config.ts;
 * keep both in step. Turn it off with the option t2_pack_discounts_enabled = no
 * or by deactivating the plugin. It never stacks with Elite Edge Commerce's own
 * pack offers: if those are loaded (full mode), this plugin stands aside.
 * Products in the product category with slug EXCLUDED_CATEGORY (research
 * supplies such as reconstitution solution) never get a pack discount.
 */

defined( 'ABSPATH' ) || exit;

final class T2_Pack_Discounts {

	/** Minimum vials in one cart line => percent off. Highest reached tier wins. */
	const TIERS = array(
		10 => 20,
		5  => 15,
		3  => 10,
		2  => 5,
	);

	/** Product category slug whose products are never pack-discounted. Storefront: NO_BUNDLE_CATEGORY. */
	const EXCLUDED_CATEGORY = 'research-supplies';

	/** Order item meta key recording the percent applied. */
	const ORDER_META = '_t2_pack_discount_percent';

	public static function boot(): void {
		// After WooCommerce's own price setup; same hook and approach as Elite Edge's offer.
		add_action( 'woocommerce_before_calculate_totals', array( self::class, 'price' ), 25 );
		add_filter( 'woocommerce_get_item_data', array( self::class, 'item_data' ), 10, 2 );
		add_action( 'woocommerce_checkout_create_order_line_item', array( self::class, 'order_line' ), 10, 4 );
	}

	public static function enabled(): bool {
		return 'no' !== get_option( 't2_pack_discounts_enabled', 'yes' )
			&& ! class_exists( 'EE_Pack_Offers', false );
	}

	public static function percent( int $quantity ): int {
		foreach ( self::TIERS as $minimum => $percent ) {
			if ( $quantity >= $minimum ) {
				return $percent;
			}
		}
		return 0;
	}

	/** Simple products and variations with a price, sold in quantities, outside the excluded category. */
	public static function eligible( $product ): bool {
		return $product instanceof WC_Product
			&& $product->is_type( array( 'simple', 'variation' ) )
			&& ! $product->is_sold_individually()
			&& (float) $product->get_price( 'edit' ) > 0
			&& ! has_term( self::EXCLUDED_CATEGORY, 'product_cat', $product->get_parent_id() ?: $product->get_id() )
			&& (bool) apply_filters( 't2_pack_discount_eligible', true, $product );
	}

	/** Unit price after the tier discount, rounded to whole cents with integer arithmetic. */
	public static function unit_price( float $base, int $quantity ): float {
		$decimals = wc_get_price_decimals();
		$factor   = 10 ** $decimals;
		$minor    = (int) round( $base * $factor );
		$percent  = self::percent( $quantity );
		return round( $minor * ( 100 - $percent ) / 100 ) / $factor;
	}

	public static function price( $cart ): void {
		if ( ! $cart instanceof WC_Cart || ! self::enabled() ) {
			return;
		}
		foreach ( $cart->get_cart() as $key => $item ) {
			// A fresh product each time, so repeated calculations never compound the discount.
			$source = wc_get_product( $item['variation_id'] ?: $item['product_id'] );
			if ( ! self::eligible( $source ) || self::percent( (int) $item['quantity'] ) < 1 ) {
				continue;
			}
			$product = clone $source;
			$product->set_price( self::unit_price( (float) $source->get_price( 'edit' ), (int) $item['quantity'] ) );
			$cart->cart_contents[ $key ]['data'] = $product;
		}
	}

	/** "Bundle & Save: 10% off" under the line in the WooCommerce cart, checkout and Store API. */
	public static function item_data( array $data, array $item ): array {
		if ( ! self::enabled() ) {
			return $data;
		}
		$product = wc_get_product( ( $item['variation_id'] ?? 0 ) ?: ( $item['product_id'] ?? 0 ) );
		$percent = self::percent( (int) ( $item['quantity'] ?? 0 ) );
		if ( $percent > 0 && self::eligible( $product ) ) {
			$data[] = array(
				'key'   => __( 'Bundle & Save', 't2-pack-discounts' ),
				'value' => sprintf( /* translators: %d: percent */ __( '%d%% off', 't2-pack-discounts' ), $percent ),
			);
		}
		return $data;
	}

	/** Records the tier on the order line, so the order shows why the price is lower. */
	public static function order_line( $line, $cart_key, $values, $order ): void {
		if ( ! self::enabled() || ! $line instanceof WC_Order_Item_Product ) {
			return;
		}
		$product = wc_get_product( ( $values['variation_id'] ?? 0 ) ?: ( $values['product_id'] ?? 0 ) );
		$percent = self::percent( (int) ( $values['quantity'] ?? 0 ) );
		if ( $percent > 0 && self::eligible( $product ) ) {
			$line->add_meta_data( self::ORDER_META, $percent, true );
			$line->add_meta_data( __( 'Bundle & Save', 't2-pack-discounts' ), sprintf( '%d%% off', $percent ), true );
		}
	}
}

add_action(
	'plugins_loaded',
	static function (): void {
		if ( class_exists( 'WooCommerce', false ) ) {
			T2_Pack_Discounts::boot();
		}
	}
);
