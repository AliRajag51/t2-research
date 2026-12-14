<?php
/**
 * Public store reviews, as data rather than as somebody else's markup.
 *
 * A reviews plugin will happily render its own widget, but a headless
 * storefront cannot use that: the markup arrives with the vendor's classes and
 * needs the vendor's stylesheet and script to look like anything. So this
 * serves the numbers and the words, and the storefront draws them in its own
 * design.
 *
 * The route is deliberately generic. It knows nothing about which plugin holds
 * the reviews - it asks, through `nvm_bridge_store_reviews`, and returns
 * whatever comes back in one fixed shape. The adapter at the bottom of this
 * file is the Elite Edge answer to that filter and is the only part that knows
 * Pep Review Pro exists; it stays quiet unless that plugin's table is present.
 * A different storefront drops the adapter and keeps the route.
 *
 * Public and GET on purpose: these reviews are already public on the shop, so
 * there is nothing here to gate. Nothing customer-identifying is exposed - a
 * reviewer's display name and their words, which is what a review is.
 */

defined( 'ABSPATH' ) || exit;

final class NVM_Store_Reviews {

	/** Bumped only when the response shape changes in a way that breaks a reader. */
	const CONTRACT = 1;

	/** The most reviews one request will return, however many are asked for. */
	const MAX_LIMIT = 100;

	const DEFAULT_LIMIT = 24;

	/** Cache the assembled payload briefly; reviews are not live-critical. */
	const CACHE_TTL = 300;

	public static function boot(): void {
		add_action( 'rest_api_init', array( self::class, 'routes' ) );
		add_filter( 'nvm_bridge_store_reviews', array( 'NVM_Pep_Review_Adapter', 'reviews' ), 10, 2 );
	}

	public static function routes(): void {
		register_rest_route(
			'nvm/v1',
			'/reviews',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => array( self::class, 'read' ),
				'args'                => array(
					'limit' => array(
						'required'          => false,
						'sanitize_callback' => 'absint',
					),
				),
			)
		);
	}

	public static function read( WP_REST_Request $request ) {
		$limit = (int) $request->get_param( 'limit' );
		$limit = $limit > 0 ? min( $limit, self::MAX_LIMIT ) : self::DEFAULT_LIMIT;

		$key    = 'nvm_store_reviews_' . $limit;
		$cached = get_transient( $key );

		if ( is_array( $cached ) ) {
			return rest_ensure_response( $cached );
		}

		/**
		 * Supply the store's reviews.
		 *
		 * @param array|null $reviews Null until an adapter answers.
		 * @param int        $limit   Maximum number of reviews wanted.
		 */
		$supplied = apply_filters( 'nvm_bridge_store_reviews', null, $limit );

		$payload = array(
			'contract' => self::CONTRACT,
			'summary'  => self::summary( is_array( $supplied ) ? $supplied : array() ),
			'reviews'  => self::shape( is_array( $supplied ) ? $supplied : array(), $limit ),
		);

		set_transient( $key, $payload, self::CACHE_TTL );

		return rest_ensure_response( $payload );
	}

	/**
	 * The aggregate, computed over everything the adapter returned.
	 *
	 * Counted before the list is trimmed, so "4.8 from 89 reviews" stays true
	 * on a page showing twenty of them.
	 */
	private static function summary( array $reviews ): array {
		$count         = 0;
		$total         = 0;
		$verified      = 0;
		$distribution  = array( 1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0 );

		foreach ( $reviews as $review ) {
			$rating = (int) ( $review['rating'] ?? 0 );

			if ( $rating < 1 || $rating > 5 ) {
				continue;
			}

			++$count;
			$total += $rating;
			++$distribution[ $rating ];

			if ( ! empty( $review['verified'] ) ) {
				++$verified;
			}
		}

		return array(
			'count'        => $count,
			/* One decimal is what a star row can actually show. */
			'average'      => $count ? round( $total / $count, 1 ) : null,
			'verified'     => $verified,
			'distribution' => $distribution,
		);
	}

	/** The reviews themselves, trimmed and stripped to printable text. */
	private static function shape( array $reviews, int $limit ): array {
		$out = array();

		foreach ( array_slice( $reviews, 0, $limit ) as $review ) {
			$rating = (int) ( $review['rating'] ?? 0 );

			if ( $rating < 1 || $rating > 5 ) {
				continue;
			}

			$out[] = array(
				'id'       => (string) ( $review['id'] ?? '' ),
				'name'     => self::text( $review['name'] ?? '', 80 ),
				'rating'   => $rating,
				'title'    => self::text( $review['title'] ?? '', 160 ),
				'body'     => self::text( $review['body'] ?? '', 1200 ),
				'verified' => (bool) ( $review['verified'] ?? false ),
				/* ISO 8601 so the storefront can format it in the reader's
				   locale rather than guessing at WordPress's. */
				'date'     => self::date( $review['date'] ?? '' ),
			);
		}

		return $out;
	}

	private static function text( $value, int $max ): string {
		$value = wp_strip_all_tags( (string) $value, true );
		$value = html_entity_decode( $value, ENT_QUOTES, 'UTF-8' );
		$value = trim( preg_replace( '/\s+/u', ' ', $value ) );

		return function_exists( 'mb_substr' ) ? mb_substr( $value, 0, $max ) : substr( $value, 0, $max );
	}

	private static function date( $value ): string {
		$raw = trim( (string) $value );

		if ( '' === $raw ) {
			return '';
		}

		$stamp = strtotime( $raw . ' UTC' );

		return $stamp ? gmdate( 'c', $stamp ) : '';
	}
}

/**
 * The Elite Edge answer to `nvm_bridge_store_reviews`: Pep Review Pro.
 *
 * Reads the plugin's own cache table, which is where its sync leaves the
 * reviews. Kept apart from the route above so that swapping the reviews plugin
 * is a change to this class alone, and so a site without Pep Review Pro simply
 * gets an empty list instead of an error.
 */
final class NVM_Pep_Review_Adapter {

	/**
	 * @param array|null $reviews Whatever an earlier adapter supplied.
	 * @param int        $limit   Maximum wanted; ignored, the summary needs them all.
	 * @return array|null
	 */
	public static function reviews( $reviews, $limit ) {
		unset( $limit );

		if ( is_array( $reviews ) ) {
			return $reviews;
		}

		global $wpdb;

		$table = $wpdb->prefix . 'pepreviews_cache';

		if ( $table !== $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) ) {
			return $reviews;
		}

		/* Every approved review, not a page of them: the aggregate is counted
		   over the lot, and the whole table is a few dozen short rows. */
		$rows = $wpdb->get_results(
			"SELECT id, reviewer_name, rating, title, body, is_verified, created_at
			 FROM {$table}
			 WHERE is_approved = 1
			 ORDER BY created_at DESC",
			ARRAY_A
		);

		if ( ! is_array( $rows ) ) {
			return $reviews;
		}

		return array_map(
			static function ( array $row ) {
				return array(
					'id'       => $row['id'],
					'name'     => $row['reviewer_name'],
					'rating'   => $row['rating'],
					'title'    => $row['title'],
					'body'     => $row['body'],
					'verified' => ! empty( $row['is_verified'] ),
					'date'     => $row['created_at'],
				);
			},
			$rows
		);
	}
}
