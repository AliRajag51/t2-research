<?php
/**
 * The product contract: `extensions.ee` on Store API products.
 *
 * The storefront reads its whole catalogue from
 * `GET /wp-json/wc/store/v1/products` and nothing else. The Store API says
 * everything about a simple product but only lists a variable product's
 * variation ids, so a storefront without this extension has to fetch each
 * variation on its own - one request per variation, which is exactly the
 * load pattern the headless build exists to avoid. Everything the storefront
 * needs beyond the stock fields is published here under one namespace:
 * the storefront key, every variation's label, attributes, sku, price,
 * stock, image and certificate, and the product's own certificate. With all
 * of it here the storefront's catalogue is one request per hundred products
 * and needs no `wc/v3` read or consumer key. Section 1 of
 * docs/integration-contract.md is the shape; this file is the only place it
 * is produced.
 *
 * Cost is kept flat on purpose. Variation objects come through
 * `wc_get_product`, which WooCommerce caches per request, and prices are
 * formatted by the Store API's own money formatter so a variation's "1899"
 * is built the same way as its parent's.
 *
 * From 0.6.0 a product whose projection was built completely carries
 * `projection: 1`, the storefront's signal to switch its fallback reads off
 * for it; a product with a visible child that did not load as a variation is
 * published without the marker and read the old way. In catalogue mode
 * (EE_Commerce::mode()) `pack_offer` is always '' and the pack-offer class is
 * never referenced, because it is never loaded.
 */

defined( 'ABSPATH' ) || exit;

final class EE_Product_Contract {

	const CONTRACT   = 1;
	const PROJECTION = 1;
	const NS         = 'ee';
	const META_KEY = '_ee_product_key';
	/** Where the store keeps a certificate of analysis: on each variation, or on a simple product itself. */
	const COA_META = '_lab_test_url';
	/** The product's storefront FAQ, written in the "Storefront FAQs" box (EE_Product_Faqs). */
	const FAQ_META = '_ee_product_faqs';
	/** The product's research details, written in the "Storefront research details" box (EE_Product_Research). */
	const RESEARCH_META = '_ee_product_research';
	/** Each research text field and its longest saved length. */
	const RESEARCH_TEXT_FIELDS = array(
		'cas'      => 40,
		'sequence' => 600,
		'formula'  => 120,
		'weight'   => 60,
		'storage'  => 1200,
		'batch'    => 80,
		'tested'   => 10,
	);
	/** The most research notes one product links to. */
	const RESEARCH_MAX_POSTS = 6;

	/** Whether pack offers are booted, and so may be advertised. Set by the bootstrap. */
	private static $offers = false;

	public static function boot( bool $offers = false ): void {
		self::$offers = $offers;
		add_action( 'woocommerce_blocks_loaded', array( self::class, 'register' ) );
	}

	/* ---------------------------------------------------------- Registration */

	/**
	 * Register once, on the product schema.
	 *
	 * The collection and the single-product route both render through
	 * `ProductSchema`, so one registration covers `/products` and
	 * `/products/{id}`. The container route is preferred; the global function
	 * is the same call for older WooCommerce builds.
	 */
	public static function register(): void {
		$args = array(
			'endpoint'        => \Automattic\WooCommerce\StoreApi\Schemas\V1\ProductSchema::IDENTIFIER,
			'namespace'       => self::NS,
			'data_callback'   => array( self::class, 'data' ),
			'schema_callback' => array( self::class, 'schema' ),
			'schema_type'     => ARRAY_A,
		);

		if ( class_exists( '\Automattic\WooCommerce\StoreApi\StoreApi' ) && class_exists( '\Automattic\WooCommerce\StoreApi\Schemas\ExtendSchema' ) ) {
			\Automattic\WooCommerce\StoreApi\StoreApi::container()
				->get( \Automattic\WooCommerce\StoreApi\Schemas\ExtendSchema::class )
				->register_endpoint_data( $args );
			return;
		}

		if ( function_exists( 'woocommerce_store_api_register_endpoint_data' ) ) {
			woocommerce_store_api_register_endpoint_data( $args );
		}
	}

	/* ------------------------------------------------------------------ Data */

	/**
	 * The `extensions.ee` object for one product.
	 *
	 * A variation asked for directly answers with its parent's contract, so
	 * `/products/{variation_id}` and `/products/{parent_id}` agree.
	 *
	 * @param WC_Product $product
	 */
	public static function data( $product ): array {
		try { return self::build_data($product); }
		catch (Throwable $error) {
			if (class_exists('EE_Observation', false)) EE_Observation::event('catalog.projection.failed', array('source'=>'commerce.projection','outcome'=>'failed','error_type'=>'Throwable'));
			throw $error;
		}
	}

	private static function build_data( $product ): array {
		if ( ! $product instanceof WC_Product ) {
			return self::empty_contract();
		}

		if ( $product->is_type( 'variation' ) ) {
			$parent = wc_get_product( $product->get_parent_id() );
			if ( $parent instanceof WC_Product ) {
				$product = $parent;
			}
		}

		$variations = $product->is_type( 'variable' ) ? self::variations( $product ) : array( 'rows' => array(), 'complete' => true );

		$data = array(
			'contract'   => self::CONTRACT,
			'key'        => self::key_for( $product ),
			// The short-circuit is the point: in catalogue mode EE_Pack_Offers
			// is never loaded, and no offer is advertised for a cart that will
			// not apply it.
			'pack_offer' => self::$offers && EE_Pack_Offers::eligible( $product ) ? 'v3' : '',
			'variations' => $variations['rows'],
			// Always present, '' when there is none.
			'coa_url'    => self::coa_url( $product ),
			// 0.9.0+: always present, [] when none were written.
			'faqs'       => self::faqs_from_meta( $product->get_meta( self::FAQ_META, true, 'edit' ) ),
			// 0.12.0+: always present; '' and [] when nothing was written.
			'research'   => self::research_contract( $product->get_meta( self::RESEARCH_META, true, 'edit' ) ),
			// 0.12.0+: when the product was last changed, ISO 8601 UTC, or ''.
			'modified'   => self::modified( $product ),
		);
		if ( $variations['complete'] ) {
			// Every visible child has its row: the storefront may stop asking
			// `wc/v3` for this product. Left off rather than claimed falsely.
			$data['projection'] = self::PROJECTION;
		}
		static $observed = array();
        $observation_kind = $variations['complete'] ? 'ok' : 'failed';
		if (!isset($observed[$observation_kind]) && class_exists('EE_Observation', false)) {
			$observed[$observation_kind] = true;
			EE_Observation::event($variations['complete'] ? 'catalog.projection.result' : 'catalog.projection.failed', array('source' => 'commerce.projection', 'outcome' => $variations['complete'] ? 'ok' : 'failed'));
		}
		return $data;
	}

	private static function empty_contract(): array {
		return array(
			'contract'   => self::CONTRACT,
			'key'        => '',
			'variations' => array(),
			'coa_url'    => '',
			'faqs'       => array(),
			'research'   => self::research_contract( null ),
			'modified'   => '',
		);
	}

	/** When the product was last changed, as ISO 8601 UTC ("2026-11-08T14:03:00+00:00"), or ''. */
	private static function modified( WC_Product $product ): string {
		$date = $product->get_date_modified( 'edit' );
		return $date ? gmdate( 'c', $date->getTimestamp() ) : '';
	}

	/**
	 * The saved research details: every text field ('' when empty) and the
	 * related post ids. Anything that is not the saved shape reads as empty.
	 *
	 * @param mixed $value
	 * @return array<string, mixed>
	 */
	public static function research_from_meta( $value ): array {
		$value = is_array( $value ) ? $value : array();
		$out   = array();
		foreach ( self::RESEARCH_TEXT_FIELDS as $key => $length ) {
			$out[ $key ] = is_scalar( $value[ $key ] ?? null ) ? mb_substr( trim( (string) $value[ $key ] ), 0, $length ) : '';
		}
		$ids = array();
		foreach ( is_array( $value['post_ids'] ?? null ) ? $value['post_ids'] : array() as $id ) {
			$id = absint( $id );
			if ( $id > 0 && ! in_array( $id, $ids, true ) ) {
				$ids[] = $id;
			}
		}
		$out['post_ids'] = array_slice( $ids, 0, self::RESEARCH_MAX_POSTS );
		return $out;
	}

	/**
	 * `extensions.ee.research`: the text fields as saved and `posts`, the
	 * slugs of the related notes that are still published (the storefront
	 * serves a note at /blog/{slug}).
	 *
	 * @param mixed $value
	 * @return array<string, mixed>
	 */
	private static function research_contract( $value ): array {
		$saved = self::research_from_meta( $value );
		$posts = array();
		foreach ( $saved['post_ids'] as $id ) {
			if ( 'publish' === get_post_status( $id ) && 'post' === get_post_type( $id ) ) {
				$slug = (string) get_post_field( 'post_name', $id );
				if ( '' !== $slug ) {
					$posts[] = $slug;
				}
			}
		}
		unset( $saved['post_ids'] );
		$saved['posts'] = $posts;
		return $saved;
	}

	/**
	 * The raw `_lab_test_url` of a product or variation, or ''. Published as
	 * stored; the storefront accepts only a PDF under /wp-content/uploads/,
	 * exactly as it does for the same meta read over `wc/v3`.
	 */
	private static function coa_url( WC_Product $product ): string {
		$value = $product->get_meta( self::COA_META, true, 'edit' );
		return is_scalar( $value ) ? trim( (string) $value ) : '';
	}

	/**
	 * A stored FAQ list as `{question, answer}` string pairs, dropping any
	 * pair with an empty side. Anything that is not a list of pairs is [].
	 *
	 * @param mixed $value
	 * @return array<int, array{question:string, answer:string}>
	 */
	public static function faqs_from_meta( $value ): array {
		$out = array();
		foreach ( is_array( $value ) ? $value : array() as $row ) {
			if ( ! is_array( $row ) || ! is_scalar( $row['question'] ?? null ) || ! is_scalar( $row['answer'] ?? null ) ) {
				continue;
			}
			$question = trim( (string) $row['question'] );
			$answer   = trim( (string) $row['answer'] );
			if ( '' !== $question && '' !== $answer ) {
				$out[] = array(
					'question' => $question,
					'answer'   => $answer,
				);
			}
		}
		return $out;
	}

	/**
	 * The variation's image as `wc/v3` reports it - its own, or its parent's
	 * when it has none - or null.
	 *
	 * @return array{src:string, alt:string}|null
	 */
	private static function image_for( WC_Product_Variation $variation ): ?array {
		$image_id = (int) $variation->get_image_id();
		if ( $image_id < 1 ) {
			return null;
		}
		$source = wp_get_attachment_image_src( $image_id, 'full' );
		if ( ! is_array( $source ) || empty( $source[0] ) ) {
			return null;
		}
		return array(
			'src' => (string) $source[0],
			'alt' => (string) get_post_meta( $image_id, '_wp_attachment_image_alt', true ),
		);
	}

	/* ------------------------------------------------------------------- Key */

	/**
	 * Storefront key: an explicit `_ee_product_key` meta wins, then the slug.
	 * The override exists so a WordPress slug can stay as it is while the
	 * storefront addresses the product under another name.
	 */
	public static function key_for( WC_Product $product ): string {
		$meta = trim( (string) $product->get_meta( self::META_KEY, true, 'edit' ) );
		if ( '' !== $meta ) {
			return sanitize_title( $meta );
		}

		return (string) $product->get_slug();
	}

	/** Reverse lookup: storefront key => product id, for the CLI. */
	public static function product_id_for_key( string $key ): int {
		$key = sanitize_title( $key );
		if ( '' === $key ) {
			return 0;
		}

		$by_meta = get_posts(
			array(
				'post_type'      => 'product',
				'post_status'    => 'any',
				'posts_per_page' => 1,
				'fields'         => 'ids',
				'meta_key'       => self::META_KEY, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
				'meta_value'     => $key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
			)
		);
		if ( $by_meta ) {
			return (int) $by_meta[0];
		}

		$post = get_page_by_path( $key, OBJECT, 'product' );

		return $post instanceof WP_Post ? (int) $post->ID : 0;
	}

	/* ------------------------------------------------------------ Variations */

	/**
	 * Every visible variation, with what the storefront prints and charges,
	 * and whether every visible child made it into a row.
	 *
	 * The children come from `get_visible_children()`, intended to be the
	 * ids the Store API lists for the same product; the storefront compares
	 * the rows against that native list id for id. The correspondence is not
	 * proven by the harness (it fakes WooCommerce); the staging parity check
	 * in docs/integration-contract.md confirms it before production. Sorted
	 * by menu order, then id, so the shop owner's arrangement of the options
	 * is the storefront's arrangement too; whether the native list and the
	 * `wc/v3` variations read use the same order is part of that check.
	 *
	 * @return array{rows: array<int, array>, complete: bool}
	 */
	private static function variations( WC_Product $product ): array {
		$rows     = array();
		$complete = true;
		foreach ( $product->get_visible_children() as $child_id ) {
			$variation = wc_get_product( $child_id );
			if ( ! $variation instanceof WC_Product_Variation ) {
				$complete = false;
				continue;
			}
			$attributes = self::attributes_for( $variation );
			$rows[]     = array(
				'id'            => $variation->get_id(),
				'label'         => self::label_for( $attributes ),
				'attributes'    => $attributes,
				'sku'           => (string) $variation->get_sku(),
				'price'         => self::money( $variation ),
				'regular_price' => self::money( $variation, $variation->get_regular_price() ),
				// Stock alone. `is_purchasable()` is answered per visitor on
				// this site (Peptide Compliance Registration refuses an
				// anonymous caller), and the storefront's catalogue read is
				// anonymous and shared, so folding it in would mark every
				// variation sold out. WooCommerce decides who may buy at the
				// cart; a variation with no price is unsellable through "".
				'in_stock'      => $variation->is_in_stock(),
				'image'         => self::image_for( $variation ),
				'coa_url'       => self::coa_url( $variation ),
				'menu_order'    => (int) $variation->get_menu_order(),
			);
		}

		usort(
			$rows,
			static function ( array $a, array $b ): int {
				return $a['menu_order'] <=> $b['menu_order'] ?: $a['id'] <=> $b['id'];
			}
		);

		foreach ( $rows as &$row ) {
			unset( $row['menu_order'] );
		}
		unset( $row );

		return array(
			'rows'     => $rows,
			'complete' => $complete,
		);
	}

	/**
	 * A variation's attributes as `{name, value}` pairs the customer would
	 * recognise: the attribute label rather than its taxonomy slug, and the
	 * term name rather than its slug. An "Any ..." attribute (empty value)
	 * is left out; it describes nothing about this variation.
	 *
	 * @return array<int, array{name:string, value:string}>
	 */
	private static function attributes_for( WC_Product_Variation $variation ): array {
		$out = array();
		foreach ( $variation->get_variation_attributes( false ) as $taxonomy => $slug ) {
			$slug = (string) $slug;
			if ( '' === $slug ) {
				continue;
			}
			$name  = wc_attribute_label( (string) $taxonomy, $variation );
			$value = $slug;
			if ( taxonomy_exists( (string) $taxonomy ) ) {
				$term = get_term_by( 'slug', $slug, (string) $taxonomy );
				if ( $term instanceof WP_Term ) {
					$value = $term->name;
				}
			}
			$out[] = array(
				'name'  => (string) $name,
				'value' => (string) $value,
			);
		}
		return $out;
	}

	/** "Small" for one attribute, "Small / Blue" for two. */
	private static function label_for( array $attributes ): string {
		return implode( ' / ', array_map( static fn( array $attribute ) => $attribute['value'], $attributes ) );
	}

	/* ---------------------------------------------------------------- Prices */

	/**
	 * A price in minor units, built the way `ProductSchema` builds the
	 * parent's: the shop's tax display mode picks the incl/excl function, and
	 * the Store API money formatter rounds half up to `wc_get_price_decimals`
	 * places and drops the point.
	 *
	 * @param WC_Product  $product
	 * @param string|null $price   A price to format instead of the product's own.
	 */
	public static function money( WC_Product $product, ?string $price = null ): string {
		// No price at all is published as "", which the storefront reads as
		// "not for sale", never as zero.
		if ( null === $price ? '' === (string) $product->get_price( 'edit' ) : '' === $price ) {
			return '';
		}
		$args = null === $price ? array() : array( 'price' => $price );
		$mode = get_option( 'woocommerce_tax_display_shop' );
		$raw  = 'incl' === $mode
			? wc_get_price_including_tax( $product, $args )
			: wc_get_price_excluding_tax( $product, $args );

		$decimals = wc_get_price_decimals();

		if ( class_exists( '\Automattic\WooCommerce\StoreApi\StoreApi' ) && class_exists( '\Automattic\WooCommerce\StoreApi\Schemas\ExtendSchema' ) ) {
			try {
				$formatter = \Automattic\WooCommerce\StoreApi\StoreApi::container()
					->get( \Automattic\WooCommerce\StoreApi\Schemas\ExtendSchema::class )
					->get_formatter( 'money' );
				return (string) $formatter->format(
					$raw,
					array(
						'decimals'      => $decimals,
						'rounding_mode' => PHP_ROUND_HALF_UP,
					)
				);
			} catch ( \Throwable $e ) { // phpcs:ignore Generic.CodeAnalysis.EmptyStatement.DetectedCatch
				// Fall through to the same arithmetic the formatter uses.
			}
		}

		return (string) (int) round( (float) $raw * pow( 10, $decimals ), 0, PHP_ROUND_HALF_UP );
	}

	/* ---------------------------------------------------------------- Schema */

	public static function schema(): array {
		return array(
			'pack_offer' => array( 'type' => 'string', 'enum' => array( '', 'v1', 'v2', 'v3' ), 'readonly' => true ),
			'contract'   => array(
				'description' => __( 'Contract version of this object.', 'elite-edge-commerce' ),
				'type'        => 'integer',
				'readonly'    => true,
			),
			'projection' => array(
				'description' => __( 'Present (1) when this object is the complete catalogue projection of the product.', 'elite-edge-commerce' ),
				'type'        => 'integer',
				'readonly'    => true,
			),
			'key'        => array(
				'description' => __( 'Storefront key: the slug unless overridden.', 'elite-edge-commerce' ),
				'type'        => 'string',
				'readonly'    => true,
			),
			'coa_url'    => array(
				'description' => __( 'The product\'s own certificate of analysis URL (simple products), or an empty string.', 'elite-edge-commerce' ),
				'type'        => 'string',
				'readonly'    => true,
			),
			'faqs'       => array(
				'description' => __( 'The storefront FAQ as plain-text question and answer pairs, or an empty list.', 'elite-edge-commerce' ),
				'type'        => 'array',
				'readonly'    => true,
				'items'       => array(
					'type'       => 'object',
					'properties' => array(
						'question' => array( 'type' => 'string' ),
						'answer'   => array( 'type' => 'string' ),
					),
				),
			),
			'research'   => array(
				'description' => __( 'Research details for the product page: CAS number, sequence, formula, weight, storage, current batch and test date (empty strings when unset), and the slugs of related published posts.', 'elite-edge-commerce' ),
				'type'        => 'object',
				'readonly'    => true,
				'properties'  => array(
					'cas'      => array( 'type' => 'string' ),
					'sequence' => array( 'type' => 'string' ),
					'formula'  => array( 'type' => 'string' ),
					'weight'   => array( 'type' => 'string' ),
					'storage'  => array( 'type' => 'string' ),
					'batch'    => array( 'type' => 'string' ),
					'tested'   => array( 'type' => 'string' ),
					'posts'    => array(
						'type'  => 'array',
						'items' => array( 'type' => 'string' ),
					),
				),
			),
			'modified'   => array(
				'description' => __( 'When the product was last changed, ISO 8601 UTC, or an empty string.', 'elite-edge-commerce' ),
				'type'        => 'string',
				'readonly'    => true,
			),
			'variations' => array(
				'description' => __( 'Every visible variation with its label, attributes, sku, minor-unit prices, stock, image and certificate.', 'elite-edge-commerce' ),
				'type'        => 'array',
				'readonly'    => true,
				'items'       => array(
					'type'       => 'object',
					'properties' => array(
						'id'            => array( 'type' => 'integer' ),
						'label'         => array( 'type' => 'string' ),
						'attributes'    => array(
							'type'  => 'array',
							'items' => array(
								'type'       => 'object',
								'properties' => array(
									'name'  => array( 'type' => 'string' ),
									'value' => array( 'type' => 'string' ),
								),
							),
						),
						'sku'           => array( 'type' => 'string' ),
						'price'         => array( 'type' => 'string' ),
						'regular_price' => array( 'type' => 'string' ),
						'in_stock'      => array( 'type' => 'boolean' ),
						'image'         => array(
							'type'       => array( 'object', 'null' ),
							'properties' => array(
								'src' => array( 'type' => 'string' ),
								'alt' => array( 'type' => 'string' ),
							),
						),
						'coa_url'       => array( 'type' => 'string' ),
					),
				),
			),
		);
	}
}
