<?php
/** One storage box for $400 USD of products (apparel excluded) after discounts, excluding tax/shipping. Never for wholesale customers. */
defined( 'ABSPATH' ) || exit;

final class EE_Storage_Gift {
	const KEY = '_ee_storage_gift';
	private static $syncing = false;
	private static $adding = false;
	private static $product_id = null;

	public static function boot(): void {
		add_action( 'woocommerce_after_calculate_totals', array( self::class, 'sync' ), 30 );
		add_action( 'woocommerce_before_calculate_totals', array( self::class, 'price' ), 30 );
		add_filter( 'woocommerce_add_to_cart_validation', array( self::class, 'validate_add' ), 20, 3 );
		add_filter( 'woocommerce_is_purchasable', array( self::class, 'purchasable' ), 30, 2 );
		add_filter( 'woocommerce_cart_item_is_purchasable', array( self::class, 'session_item' ), 30, 3 );
		add_filter( 'woocommerce_get_item_data', array( self::class, 'item_data' ), 20, 2 );
		add_action( 'woocommerce_checkout_create_order_line_item', array( self::class, 'order_line' ), 20, 4 );
	}

	public static function product_id(): int {
		if ( null === self::$product_id ) {
			$post = get_page_by_path( 'free-storage-box', OBJECT, 'product' );
			self::$product_id = $post ? (int) $post->ID : 0;
		}
		return self::$product_id;
	}

	public static function qualifies( $cart ): bool {
		if ( ! $cart instanceof WC_Cart || 'USD' !== get_woocommerce_currency() ) {
			return false;
		}
		// Wholesale customers never get the box (0.14.0; EE_Pack_Offers::excluded_customer).
		if ( EE_Pack_Offers::excluded_customer() ) {
			return false;
		}
		$total = 0;
		foreach ( $cart->get_cart() as $item ) {
			if ( (int) $item['product_id'] === self::product_id() || ! empty( $item[ EE_Pack_Offers::GIFT ] ) ) {
				continue;
			}
			if ( self::counts( (int) $item['product_id'] ) ) {
				// line_total is WooCommerce's post-coupon, tax-exclusive amount.
				$total += (int) round( (float) ( $item['line_total'] ?? 0 ) * 100 );
			}
		}
		return $total >= 40000;
	}

	/* Every product counts toward the box except apparel. This used to be the
	   one "peptides" category; in October 2026 the catalogue was split into
	   research categories (and some products left uncategorized), and the old
	   term was removed, which made every cart count $0. Matched by category
	   slug or name, as the pack offers match theirs. */
	public static function counts( int $product_id ): bool {
		$terms = get_the_terms( $product_id, 'product_cat' );
		foreach ( is_array( $terms ) ? $terms : array() as $term ) {
			if ( preg_match( '/apparel/i', $term->slug . ' ' . $term->name ) ) {
				return false;
			}
		}
		return true;
	}

	/** Run after WooCommerce has finished its totals object, then recalculate once if needed. */
	public static function sync( $cart ): void {
		if ( self::$syncing || ! $cart instanceof WC_Cart || ! self::product_id() ) {
			return;
		}
		self::$syncing = true;
		try {
			$product = wc_get_product( self::product_id() );
			$eligible = self::qualifies( $cart ) && $product && 'publish' === $product->get_status()
				&& $product->is_in_stock() && $product->has_enough_stock( 1 );
			if ( class_exists( 'EE_Observation', false ) ) EE_Observation::promotion( (string) spl_object_id( $cart ), 'storage_gift', 'evaluated', $eligible ? 'eligible' : 'ineligible' );
			$kept = false;
			$changed = false;
			foreach ( $cart->get_cart() as $key => $item ) {
				if ( (int) $item['product_id'] !== self::product_id() ) {
					continue;
				}
				if ( ! $eligible || $kept || empty( $item[ self::KEY ] ) ) {
					$removed = $cart->remove_cart_item( $key );
					$changed = true;
					if ( class_exists( 'EE_Observation', false ) ) EE_Observation::promotion( (string) $key, 'storage_gift', $removed ? 'removed' : 'refused', $eligible ? 'eligible' : 'ineligible' );
				} else {
					$kept = true;
					if ( 1 !== (int) $item['quantity'] ) {
						$adjusted = $cart->set_quantity( $key, 1, false );
						$changed = true;
						if ( class_exists( 'EE_Observation', false ) ) EE_Observation::promotion( (string) $key, 'storage_gift', $adjusted ? 'adjusted' : 'refused', 'eligible' );
					}
				}
			}
			if ( $eligible && ! $kept ) {
				self::$adding = true;
				try {
					$added = $cart->add_to_cart( self::product_id(), 1, 0, array(), array( self::KEY => true ) );
					$changed = (bool) $added || $changed;
					if ( class_exists( 'EE_Observation', false ) ) EE_Observation::promotion( (string) spl_object_id( $cart ), 'storage_gift', $added ? 'applied' : 'refused', 'eligible' );
				} finally {
					self::$adding = false;
				}
			}
			if ( $changed ) {
				$cart->calculate_totals();
			}
		} finally {
			self::$syncing = false;
		}
	}

	public static function price( $cart ): void {
		foreach ( $cart->get_cart() as $key => $item ) {
			if ( (int) $item['product_id'] === self::product_id() && ! empty( $item[ self::KEY ] ) ) {
				$product = clone $item['data'];
				$product->set_price( 0 );
				$cart->cart_contents[ $key ]['data'] = $product;
			}
		}
	}

	public static function validate_add( $passed, $product_id, $quantity ) {
		if ( (int) $product_id === self::product_id() && ! self::$adding ) {
			if ( class_exists( 'EE_Observation', false ) ) EE_Observation::promotion( 'direct-add', 'storage_gift', 'refused', 'unavailable', null, 'customer' );
			wc_add_notice( 'The free storage box is added automatically with $400 in peptides after discounts.', 'error' );
			return false;
		}
		return $passed;
	}

	public static function purchasable( $purchasable, $product ) {
		if ( $product->get_id() !== self::product_id() ) {
			return $purchasable;
		}
		return 'publish' === $product->get_status() && ( self::$adding || ( WC()->cart && self::qualifies( WC()->cart ) ) );
	}

	/* WooCommerce re-checks each saved line while it rebuilds the cart from the
	   session, before the other lines are back, so `qualifies()` would see an
	   empty cart and drop the box with "can no longer be purchased". Keep a box
	   this class added through that check; `sync()` re-tests it on the totals
	   that follow and removes it then if the cart no longer qualifies. */
	public static function session_item( $purchasable, $key, $values, $product = null ) {
		if ( $purchasable || empty( $values[ self::KEY ] ) || (int) ( $values['product_id'] ?? 0 ) !== self::product_id() ) {
			return $purchasable;
		}
		return $product instanceof WC_Product && 'publish' === $product->get_status();
	}

	public static function item_data( array $data, array $item ): array {
		if ( ! empty( $item[ self::KEY ] ) ) {
			$data[] = array( 'key' => 'Offer', 'value' => 'Free storage box with $400 in peptides after discounts' );
		}
		return $data;
	}

	public static function order_line( $line, $key, $values, $order ): void {
		foreach ( self::item_data( array(), $values ) as $data ) {
			$line->add_meta_data( $data['key'], $data['value'], true );
		}
	}
}
