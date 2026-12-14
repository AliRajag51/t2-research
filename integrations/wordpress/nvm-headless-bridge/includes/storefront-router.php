<?php
/**
 * The only customer redirect policy on WordPress.
 *
 * Native checkout, payment handling and order receipts stay on WordPress.
 * Every other customer page belongs to the configured headless storefront.
 */

defined( 'ABSPATH' ) || exit;

final class NVM_Storefront_Router {
	const OPT_RETURN_LINK     = 'nvm_bridge_return_link';

	/* Query parameters an affiliate or campaign link may carry. Only the
	   storefront can read them, so dropping them on the way there loses the
	   referral and logs nothing. Trim this list to change what survives. */
	private const CARRY_QUERY = array(
		'ref', 'campaign', 'aff', 'wpam_id', 'click_id', 'coupon_code', 'dcode', 'sub_id',
		'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
		'fbclid', 'gclid', 'ttclid', 'msclkid', 'irclickid', 'nvm-cart-return',
	);

	public static function boot(): void {
		add_filter( 'nvm_bridge_frontend_url', array( self::class, 'follow_handoff_origin' ) );
		add_action( 'template_redirect', array( self::class, 'route_customer_request' ), 4 );

		/* Only a storefront that has taken over customer traffic may tell
		 * crawlers to leave WordPress alone. While WordPress still owns the
		 * shop, its pages are the ones that must stay indexed. */
		if ( NVM_Headless_Bridge::nextjs_owns_traffic() ) {
			add_filter( 'wp_robots', array( self::class, 'block_backend_indexing' ) );
			add_filter( 'robots_txt', array( self::class, 'robots_txt' ), 99, 2 );
		}

		if ( 'yes' === get_option( self::OPT_RETURN_LINK, 'yes' ) ) {
			add_action( 'wp_footer', array( self::class, 'render_return_link' ) );
		}
	}

	/** Use the validated origin stored with the active checkout handoff. */
	public static function follow_handoff_origin( $fallback ) {
		static $resolving = false;

		if ( $resolving ) {
			return $fallback;
		}

		$code = isset( $_COOKIE[ NVM_Headless_Bridge::RETURN_COOKIE ] )
			? (string) $_COOKIE[ NVM_Headless_Bridge::RETURN_COOKIE ]
			: '';

		if ( ! preg_match( '/\A[a-f0-9]{48}\z/D', $code ) ) {
			return $fallback;
		}

		$context = get_transient( NVM_Headless_Bridge::RETURN_PREFIX . hash( 'sha256', $code ) );

		if ( ! is_array( $context ) || empty( $context['frontend'] ) ) {
			return $fallback;
		}

		$origin    = (string) $context['frontend'];
		$resolving = true;
		$allowed   = NVM_Headless_Bridge::frontend_urls();
		$resolving = false;

		return in_array( $origin, $allowed, true ) ? $origin : $fallback;
	}

	public static function route_customer_request(): void {
		if ( ! NVM_Headless_Bridge::nextjs_owns_traffic() || self::machine_request() || ! function_exists( 'is_checkout' ) ) {
			return;
		}

		if ( is_page() ) {
            $id = (int) get_queried_object_id();
            $settings = get_option( 'affwp_settings', array() );
            $registration = is_array( $settings ) ? (int) ( $settings['affiliates_registration_page'] ?? 0 ) : 0;
            if ( ( $registration && $id === $registration )
                || 'affiliate-registration-page' === trim( (string) get_page_uri( $id ), '/' )
                || has_shortcode( (string) get_post_field( 'post_content', $id ), 'affiliate_registration' ) ) {
                self::redirect( '/affiliate-registration-page', array(), 303 );
            }
            if ( self::is_affiliate_page() ) return;
        }

		/* Payment retries, gateway processing and receipts belong to WooCommerce. */
		if ( is_checkout() ) {
			if ( is_order_received_page() || is_wc_endpoint_url( 'order-pay' ) || isset( $_GET['wc-ajax'] ) ) {
				return;
			}

			if ( NVM_Headless_Bridge::checkout_account_required() && ! is_user_logged_in() ) {
				self::redirect( NVM_Headless_Bridge::path( 'account' ), array(
					'from'  => NVM_Headless_Bridge::path( 'api_checkout' ),
					'error' => 'signin_to_checkout',
				), 302 );
			}

			/* A plain checkout URL is not an entry point. A successful handoff
			 * creates the short-lived return binding that proves this browser
			 * arrived with an adopted cart and validated storefront origin. */
			if ( '' === self::follow_handoff_origin( '' ) ) {
				self::redirect( NVM_Headless_Bridge::path( 'cart' ), array( 'error' => 'checkout_handoff_required' ), 302 );
			}

			return;
		}

		if ( function_exists( 'is_cart' ) && is_cart() ) {
			self::redirect( NVM_Headless_Bridge::path( 'cart' ) );
		}

		if ( function_exists( 'is_account_page' ) && is_account_page() ) {
			/* These endpoints still depend on WooCommerce and payment-gateway
			 * templates. Keep them native until the storefront implements them. */
			if ( is_wc_endpoint_url( 'downloads' ) || is_wc_endpoint_url( 'payment-methods' ) || is_wc_endpoint_url( 'add-payment-method' ) ) {
				return;
			}
			self::redirect( self::account_path() );
		}

		if ( function_exists( 'is_shop' ) && is_shop() ) {
			self::redirect( NVM_Headless_Bridge::path( 'shop' ) );
		}

		if ( function_exists( 'is_product' ) && is_product() ) {
			self::redirect( NVM_Headless_Bridge::path( 'product', array(
				'slug' => sanitize_title( (string) get_post_field( 'post_name', get_queried_object_id() ) ),
			) ) );
		}

		if ( function_exists( 'is_product_category' ) && is_product_category() ) {
			$term = get_queried_object();
			self::redirect( NVM_Headless_Bridge::path( 'shop' ), array( 'category' => is_object( $term ) ? (string) $term->slug : '' ) );
		}

		if ( is_search() ) {
			self::redirect( NVM_Headless_Bridge::path( 'shop' ), array( 'search' => get_search_query( false ) ) );
		}

		if ( is_front_page() || is_home() ) {
			self::redirect( NVM_Headless_Bridge::path( 'home' ) );
		}

		if ( is_page() ) {
			/* AffiliateWP owns its forms, sessions, referral cookies and dashboard.
			 * Sending these pages to a visual placeholder breaks login and signup. */
			if ( self::is_affiliate_page() ) {
				return;
			}
			self::redirect( self::page_path() );
		}
	}

	private static function is_affiliate_page(): bool {
		$id = (int) get_queried_object_id();
		$settings = get_option( 'affwp_settings', array() );
		$settings = is_array( $settings ) ? $settings : array();
		$ids = array_filter( array_map( 'absint', array(
			get_option( 'affwp_affiliate_area_page_id', 0 ),
			get_option( 'affiliate_wp_affiliate_area_page_id', 0 ),
			$settings['affiliates_page'] ?? 0,
			$settings['affiliate_area_page'] ?? 0,
			$settings['affiliates_login_page'] ?? 0,
			$settings['affiliate_login_page'] ?? 0,
			$settings['affiliates_registration_page'] ?? 0,
			$settings['affiliate_registration_page'] ?? 0,
		) ) );
		if ( $id && in_array( $id, $ids, true ) ) {
			return true;
		}
		$content = (string) get_post_field( 'post_content', $id );
		foreach ( array( 'affiliate_area', 'affiliate_login', 'affiliate_registration' ) as $shortcode ) {
			if ( has_shortcode( $content, $shortcode ) ) return true;
		}
		$slug = trim( (string) get_page_uri( $id ), '/' );
		$slugs = apply_filters( 'nvm_bridge_wordpress_owned_page_slugs', array(
			'affiliate-area', 'affiliate-login-page', 'affiliate-registration-page',
		) );
		return in_array( $slug, is_array( $slugs ) ? $slugs : array(), true );
	}

	private static function machine_request(): bool {
		return self::trusted_server_request()
			|| isset( $_GET['wc-api'] )
			|| '' !== (string) get_query_var( 'wc-api' )
			|| is_admin()
			|| wp_doing_ajax()
			|| wp_doing_cron()
			|| ( defined( 'REST_REQUEST' ) && REST_REQUEST )
			|| ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST )
			|| ( defined( 'WP_CLI' ) && WP_CLI );
	}

	private static function trusted_server_request(): bool {
		$provided = (string) ( $_SERVER['HTTP_X_NVM_BRIDGE_KEY'] ?? '' );

		return '' !== $provided && hash_equals( NVM_Headless_Bridge::secret(), $provided );
	}

	private static function account_path(): string {
		if ( function_exists( 'is_wc_endpoint_url' ) ) {
			if ( is_wc_endpoint_url( 'orders' ) ) return NVM_Headless_Bridge::path( 'account_orders' );
			if ( is_wc_endpoint_url( 'view-order' ) ) {
				return NVM_Headless_Bridge::path( 'account_order', array(
					'order_id' => absint( get_query_var( 'view-order' ) ),
				) );
			}
			if ( is_wc_endpoint_url( 'downloads' ) ) return NVM_Headless_Bridge::path( 'account_downloads' );
			if ( is_wc_endpoint_url( 'edit-address' ) ) {
				$kind = 'shipping' === get_query_var( 'edit-address' ) ? 'shipping' : 'billing';
				return NVM_Headless_Bridge::path( 'account_addresses', array( 'kind' => $kind ) );
			}
			if ( is_wc_endpoint_url( 'edit-account' ) ) return NVM_Headless_Bridge::path( 'account_details' );
			if ( is_wc_endpoint_url( 'payment-methods' ) || is_wc_endpoint_url( 'add-payment-method' ) ) {
				return NVM_Headless_Bridge::path( 'account_payment' );
			}
			if ( is_wc_endpoint_url( 'lost-password' ) ) return NVM_Headless_Bridge::path( 'account_lost_password' );
		}

		return NVM_Headless_Bridge::path( 'account' );
	}

	/**
	 * WordPress page slug -> storefront path, for the pages whose storefront
	 * URL is not simply the same slug.
	 *
	 * The shipped entries cover the legal pages WooCommerce expects a shop to
	 * publish, pointed at the `legal_*` entries of the path contract. A
	 * storefront that files them somewhere else replaces the map through the
	 * option or the filter; every other page keeps falling through to its own
	 * slug, so a site that matches WordPress one-for-one needs no
	 * configuration at all.
	 */
	private static function page_map(): array {
		$map = array(
			'privacy-policy'          => NVM_Headless_Bridge::path( 'legal_privacy' ),
			'shipping-policy'         => NVM_Headless_Bridge::path( 'legal_shipping' ),
			'shipping-returns-policy' => NVM_Headless_Bridge::path( 'legal_shipping' ),
			'terms-conditions'        => NVM_Headless_Bridge::path( 'legal_terms' ),
			'terms-and-conditions'    => NVM_Headless_Bridge::path( 'legal_terms' ),
		);

		$stored = get_option( 'nvm_bridge_page_map', array() );

		if ( is_array( $stored ) ) {
			$map = array_merge( $map, $stored );
		}

		$map = apply_filters( 'nvm_bridge_page_map', $map );

		/* A mapping that is not a usable path would send a customer off the
		 * storefront entirely. Drop those entries and let the slug fall
		 * through instead. */
		$safe = array();

		foreach ( is_array( $map ) ? $map : array() as $slug => $path ) {
			$path = NVM_Headless_Bridge::safe_path( $path );

			if ( '' !== $path ) {
				$safe[ (string) $slug ] = $path;
			}
		}

		return $safe;
	}

	private static function page_path(): string {
		$slug = trim( (string) get_page_uri( get_queried_object_id() ), '/' );
		$map  = self::page_map();

		if ( isset( $map[ $slug ] ) ) return $map[ $slug ];

		return '' === $slug ? NVM_Headless_Bridge::path( 'home' ) : '/' . $slug;
	}

	/**
	 * The part of the incoming query string that must survive the hop.
	 *
	 * Values are capped because they end up in a Location header, and an
	 * unbounded one is a 500 rather than a redirect.
	 */
	private static function carried_query(): array {
		$carried = array();

		foreach ( self::CARRY_QUERY as $key ) {
			if ( ! isset( $_GET[ $key ] ) || ! is_scalar( $_GET[ $key ] ) ) {
				continue;
			}

			// Match the native affiliate navigation's 100-byte input boundary.
			// Reject rather than split oversized UTF-8 or carry control bytes.
			if ( 'campaign' === $key ) {
				if ( ! is_string( $_GET[ $key ] ) ) continue;
				$campaign = wp_unslash( $_GET[ $key ] );
				if ( strlen( $campaign ) > 100 || preg_match( '/[\x00-\x1f\x7f]/', $campaign ) || ! preg_match( '//u', $campaign ) ) continue;
			}
			$value = sanitize_text_field( wp_unslash( (string) $_GET[ $key ] ) );

			if ( '' !== $value ) {
				$carried[ $key ] = substr( $value, 0, 200 );
			}
		}

		return $carried;
	}

	private static function redirect( string $path, array $query = array(), int $status = 301 ): void {
		$frontend = NVM_Headless_Bridge::frontend_url();
		$bound     = self::follow_handoff_origin( '' );

		if ( '' === $frontend ) {
			return;
		}

		/* A local/preview origin may finish its own bound handoff, but it must
		 * never become the fallback for an unrelated production visitor. */
        // Local WordPress may exercise the cutover against its explicit local
        // allowlist. Production and staging retain the production-origin guard.
        $local = 'local' === wp_get_environment_type()
            && in_array( $frontend, NVM_Headless_Bridge::frontend_urls(), true );
		if ( $frontend !== $bound && ! $local && ! NVM_Headless_Bridge::production_origin_ready() ) {
			return;
		}

		$target_host = strtolower( (string) wp_parse_url( $frontend, PHP_URL_HOST ) );
		$this_host   = strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ) );

		if ( '' === $target_host || ( $target_host === $this_host && ! $local ) || untrailingslashit( $frontend ) === untrailingslashit( home_url() ) ) {
			return;
		}

		$url = $frontend . '/' . ltrim( $path, '/' );
		/* The router's own arguments win any collision; nothing it passes shares
		   a name with CARRY_QUERY today. */
		$query = array_merge( self::carried_query(), $query );
		$query = array_filter( $query, static fn( $value ) => '' !== (string) $value );

		if ( $query ) {
			$url = add_query_arg( $query, $url );
		}

		nocache_headers();
		do_action( 'litespeed_control_set_nocache', 'nvm storefront redirect' );
		NVM_Observation::operational('storefront.redirect', 'storefront.redirect', array('status' => $status));
		wp_redirect( esc_url_raw( $url ), $status, 'NVM Headless Core' );
		exit;
	}

	public static function render_return_link(): void {
		if ( ! NVM_Headless_Bridge::nextjs_owns_traffic() && '' === self::follow_handoff_origin( '' ) ) {
			return;
		}

		if ( ! function_exists( 'is_checkout' ) || ( ! is_checkout() && ! is_order_received_page() ) ) {
			return;
		}

		// The skin's top bar carries its own back button.
		if (
			class_exists( 'NVM_Checkout_Skin' )
			&& NVM_Checkout_Skin::skin_enabled()
			&& ! empty( NVM_Checkout_Skin::brand()['show_bar'] )
		) {
			return;
		}

		if (
			is_order_received_page()
			&& NVM_Headless_Bridge::receipt_actions_enabled()
			&& class_exists( 'NVM_Checkout_Skin' )
			&& NVM_Checkout_Skin::skin_enabled()
		) {
			return;
		}

		printf(
			'<a class="nvm-return-link" href="%s">&larr; %s</a>',
			esc_url( home_url( '/?nvm-cart-return=1' ) ),
			esc_html__( 'Back to shop', 'nvm-headless-bridge' )
		);
	}

	public static function block_backend_indexing( array $robots ): array {
		$robots['noindex']  = true;
		$robots['nofollow'] = true;
		unset( $robots['index'], $robots['follow'] );

		return $robots;
	}

	/**
	 * robots.txt for the WordPress host once the storefront owns traffic.
	 *
	 * Crawlers must still reach this host: old URLs answer with 301s to the
	 * storefront, and product images under /wp-content/uploads/ are what the
	 * storefront's schema and og:image point to. block_backend_indexing keeps
	 * the backend pages themselves out of the index. Only wp-admin is closed.
	 *
	 * A storefront sets its own body with the nvm_bridge_robots_txt filter,
	 * which receives this default, the text earlier filters produced and the
	 * blog_public setting. A site set to discourage search engines keeps
	 * WordPress's own answer.
	 */
	public static function robots_txt( $output = '', $public = '1' ): string {
		if ( '0' === (string) $public ) {
			return (string) $output;
		}

		$body = "User-agent: *\n"
			. "Disallow: /wp-admin/\n"
			. "Allow: /wp-admin/admin-ajax.php\n"
			. "Allow: /wp-content/uploads/\n";

		/* The configured origin, never the request-scoped handoff origin the
		 * nvm_bridge_frontend_url filter may supply from a cookie. */
		if ( NVM_Headless_Bridge::production_origin_ready() ) {
			$origin = defined( 'NVM_BRIDGE_FRONTEND_URL' )
				? NVM_BRIDGE_FRONTEND_URL
				: get_option( NVM_Headless_Bridge::OPT_FRONTEND, NVM_Headless_Bridge::PRODUCTION_FRONTEND );
			$body  .= "\nSitemap: " . esc_url_raw( untrailingslashit( (string) $origin ) . '/sitemap.xml' ) . "\n";
		}

		$filtered = apply_filters( 'nvm_bridge_robots_txt', $body, (string) $output, (string) $public );

		return is_string( $filtered ) ? $filtered : $body;
	}
}
