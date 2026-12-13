<?php
/** Elite Edge's approved vial offers. WooCommerce alone calculates money. */
defined( 'ABSPATH' ) || exit;

final class EE_Pack_Offers {

	const GIFT = '_ee_gift_of';
	private static $reconciling = false;

	public static function boot(): void {
		foreach ( array( 'woocommerce_cart_loaded_from_session', 'woocommerce_add_to_cart', 'woocommerce_after_cart_item_quantity_update', 'woocommerce_cart_item_removed', 'woocommerce_cart_item_restored' ) as $hook ) {
			add_action( $hook, array( self::class, 'reconcile' ), 20, 0 );
		}
		add_action( 'woocommerce_before_calculate_totals', array( self::class, 'price' ), 25 );
		add_action( 'woocommerce_blocks_loaded', array( self::class, 'register' ) );
		add_filter( 'woocommerce_get_item_data', array( self::class, 'item_data' ), 10, 2 );
		add_action( 'woocommerce_checkout_create_order_line_item', array( self::class, 'order_line' ), 10, 4 );
	}

	/** Version 3, buy more get more free: 2 paid vials earn 1, 5 earn 2, 10 earn 3. No percentage. */
	public static function eligible( $product ): bool {
		if ( $product instanceof WC_Product && $product->is_type( 'variation' ) ) {
			$product = wc_get_product( $product->get_parent_id() );
		}
		return 'yes' === get_option( 'ee_pack_offers_enabled', 'yes' )
			&& $product instanceof WC_Product
			&& (float) $product->get_price( 'edit' ) > 0
			&& $product->is_type( array( 'simple', 'variable', 'variation' ) )
			&& ! $product->is_sold_individually()
			&& ! self::is_excluded( $product )
			&& ! self::excluded_customer()
			&& (bool) apply_filters( 'ee_pack_offer_eligible', true, $product );
	}

	/**
	 * Customers who never get the free vials or the free storage box (0.14.0,
	 * the owner's request 2026-12-04): wholesale buyers, who have their own
	 * prices. Filterable as `ee_offer_excluded_roles`.
	 *
	 * The customer is the signed-in user on WordPress pages (checkout), and the
	 * cart session's owner on the storefront's Store API requests, which carry
	 * only a Cart-Token and no WordPress login. A guest session id is not a
	 * number, so a guest is never excluded.
	 */
	public static function excluded_customer(): bool {
		$id = (int) get_current_user_id();
		if ( $id < 1 && function_exists( 'WC' ) ) {
			$woo     = WC();
			$session = is_object( $woo ) && isset( $woo->session ) ? $woo->session : null;
			$owner   = is_object( $session ) && method_exists( $session, 'get_customer_id' ) ? $session->get_customer_id() : '';
			$id      = is_numeric( $owner ) ? (int) $owner : 0;
		}
		if ( $id < 1 ) {
			return false;
		}
		$user  = get_userdata( $id );
		$roles = (array) apply_filters( 'ee_offer_excluded_roles', array( 'wholesale_customer' ) );
		return $user instanceof WP_User && array() !== array_intersect( $roles, (array) $user->roles );
	}

	public static function outcome( int $quantity ): array {
		return array( 'discounted' => 0, 'percent' => 0, 'free' => $quantity >= 10 ? 3 : ( $quantity >= 5 ? 2 : ( $quantity >= 2 ? 1 : 0 ) ) );
	}

	/** Free vials are for vials: apparel and, at the owner's request, nasal sprays (by category slug or name) never qualify. */
	public static function is_excluded( WC_Product $product ): bool {
		$terms = get_the_terms( $product->get_id(), 'product_cat' );
		foreach ( is_array( $terms ) ? $terms : array() as $term ) {
			if ( preg_match( '/apparel|nasal/i', $term->slug . ' ' . $term->name ) ) {
				return true;
			}
		}
		return false;
	}

	public static function unit_price( float $base, int $quantity ): float {
		if ( $quantity < 1 ) {
			return $base;
		}
		// Leave rounding to WooCommerce at line/tax precision.
		return $base * ( 1 - self::outcome( $quantity )['percent'] / 100 );
	}

	/** Structural changes happen outside the totals pass; callbacks are reentrant. */
	public static function reconcile(): void {
		if ( self::$reconciling || ! WC()->cart ) {
			return;
		}
		self::$reconciling = true;
		try {
			$cart = WC()->cart;
			$paid = array();
			$gifts = array();
			$reserved = array();
			foreach ( $cart->get_cart() as $key => $item ) {
				if ( ! empty( $item[ self::GIFT ] ) ) {
					$parent = $item[ self::GIFT ];
					if ( isset( $gifts[ $parent ] ) ) {
						$cart->remove_cart_item( $key );
					} else {
						$gifts[ $parent ] = $key;
					}
				} else {
					$paid[ $key ] = $item;
					$stock_id = $item['data']->get_stock_managed_by_id();
					$reserved[ $stock_id ] = ( $reserved[ $stock_id ] ?? 0 ) + (int) $item['quantity'];
				}
			}
			foreach ( $gifts as $parent => $key ) {
				if ( ! isset( $paid[ $parent ] ) ) {
					$cart->remove_cart_item( $key );
				}
			}
			foreach ( $paid as $key => $item ) {
				$product = wc_get_product( $item['variation_id'] ?: $item['product_id'] );
				$free = self::eligible( $product ) && $product->is_purchasable() && $product->is_in_stock()
					? self::outcome( (int) $item['quantity'] )['free'] : 0;
				if ( $product ) {
					$stock_id = $product->get_stock_managed_by_id();
					$stock = wc_get_product( $stock_id );
					if ( $stock && $stock->managing_stock() && ! $stock->backorders_allowed() ) {
						$free = min( $free, max( 0, (int) $stock->get_stock_quantity() - ( $reserved[ $stock_id ] ?? 0 ) ) );
					}
					$reserved[ $stock_id ] = ( $reserved[ $stock_id ] ?? 0 ) + $free;
				}
				$gift_key = $gifts[ $key ] ?? '';
				if ( $gift_key && $free < 1 ) {
					$cart->remove_cart_item( $gift_key );
				} elseif ( $gift_key ) {
					$cart->set_quantity( $gift_key, $free, false );
				} elseif ( $free > 0 ) {
					$cart->add_to_cart( $item['product_id'], $free, $item['variation_id'], $item['variation'], array( self::GIFT => $key ) );
				}
			}
		} finally {
			self::$reconciling = false;
		}
	}

	public static function price( $cart ): void {
		if ( ! $cart instanceof WC_Cart ) {
			return;
		}
		foreach ( $cart->get_cart() as $key => $item ) {
			$source = wc_get_product( $item['variation_id'] ?: $item['product_id'] );
			if ( ! $source ) {
				continue;
			}
			// Clone prevents gift pricing from mutating its paid sibling's object.
			$product = clone $source;
			$gift_of = $item[ self::GIFT ] ?? '';
			$valid_gift = $gift_of && isset( $cart->cart_contents[ $gift_of ] )
				&& empty( $cart->cart_contents[ $gift_of ][ self::GIFT ] )
				&& $item['product_id'] === $cart->cart_contents[ $gift_of ]['product_id']
				&& $item['variation_id'] === $cart->cart_contents[ $gift_of ]['variation_id']
				&& self::eligible( $source )
				&& $item['quantity'] <= self::outcome( (int) $cart->cart_contents[ $gift_of ]['quantity'] )['free'];
			$base = (float) $source->get_price( 'edit' );
			$offer = false;
			$product->set_price( $valid_gift ? 0 : ( ( $offer = self::eligible( $source ) && ! $gift_of ) ? self::unit_price( $base, (int) $item['quantity'] ) : $base ) );
			$cart->cart_contents[ $key ]['data'] = $product;
			if ( class_exists( 'EE_Observation', false ) ) {
				$percent = $offer ? self::outcome( (int) $item['quantity'] )['percent'] : 0;
				EE_Observation::promotion( spl_object_id( $cart ) . ':' . $key, 'pack_discount', 'evaluated', $offer ? ( $percent ? 'discounted' : 'regular' ) : 'ineligible', $percent );
			}
		}
	}

	public static function item_data( array $data, array $item ): array {
		if ( ! empty( $item[ self::GIFT ] ) ) {
			$data[] = array( 'key' => 'Offer', 'value' => 'Free vial with your pack' );
		} elseif ( self::eligible( $item['data'] ?? null ) && self::outcome( (int) $item['quantity'] )['percent'] > 0 ) {
			$data[] = array( 'key' => 'Offer', 'value' => self::outcome( (int) $item['quantity'] )['percent'] . '% pack discount' );
		}
		return $data;
	}

	public static function order_line( $line, $key, $values, $order ): void {
		foreach ( self::item_data( array(), $values ) as $data ) {
			$line->add_meta_data( $data['key'], $data['value'], true );
		}
	}

	public static function register(): void {
		if ( ! function_exists( 'woocommerce_store_api_register_endpoint_data' ) ) {
			return;
		}
		woocommerce_store_api_register_endpoint_data( array(
			'endpoint' => \Automattic\WooCommerce\StoreApi\Schemas\V1\CartItemSchema::IDENTIFIER,
			'namespace' => 'ee',
			'data_callback' => static function ( $item ) { return array( 'gift' => ! empty( $item[ self::GIFT ] ) || ! empty( $item[ EE_Storage_Gift::KEY ] ), 'gift_label' => ! empty( $item[ EE_Storage_Gift::KEY ] ) ? 'Free storage box with your $400 peptide order' : ( ! empty( $item[ self::GIFT ] ) ? 'Free vial with your pack' : '' ) ); },
			'schema_callback' => static function () { return array( 'gift' => array( 'type' => 'boolean', 'readonly' => true ), 'gift_label' => array( 'type' => 'string', 'readonly' => true ) ); },
			'schema_type' => ARRAY_A,
		) );
	}
}
