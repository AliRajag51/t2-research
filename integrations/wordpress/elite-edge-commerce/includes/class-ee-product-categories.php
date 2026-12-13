<?php
/** Public category fields used by the storefront menu and category headings.
 * Avoid Store API's per-category review aggregation and image preparation.
 * Next caches this single read; WordPress remains the source of term data.
 */
defined( 'ABSPATH' ) || exit;

final class EE_Product_Categories {

	public static function boot(): void {
		add_action( 'rest_api_init', array( self::class, 'register' ) );
	}

	public static function register(): void {
		register_rest_route( 'ee/v1', '/product-categories', array(
			'methods'             => 'GET',
			'callback'            => array( self::class, 'read' ),
			'permission_callback' => '__return_true',
		) );
	}

	public static function read() {
		$terms = get_terms( array(
			'taxonomy'   => 'product_cat',
			'hide_empty' => false,
			'number'     => 100,
			'orderby'    => 'name',
			'order'      => 'ASC',
		) );
		if ( is_wp_error( $terms ) ) {
			return new WP_Error( 'ee_categories_unavailable', 'Categories could not be read.', array( 'status' => 503 ) );
		}
		$rows = array();
		foreach ( $terms as $term ) {
			// Match WooCommerce's Store API count, including its term-count fallback.
			$count = get_term_meta( $term->term_id, 'product_count_product_cat', true );
			$rows[] = array(
				'id'          => (int) $term->term_id,
				'name'        => $term->name,
				'slug'        => $term->slug,
				'parent'      => (int) $term->parent,
				'count'       => (int) ( $count ? $count : $term->count ),
				'description' => $term->description,
			);
		}
		return rest_ensure_response( $rows );
	}
}
