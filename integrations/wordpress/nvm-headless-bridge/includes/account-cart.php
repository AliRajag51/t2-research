<?php
/**
 * Account cart recovery for the shared headless protocol.
 *
 * Checkout moves a guest WooCommerce session onto the authenticated customer
 * and deletes the guest row. This endpoint gives the storefront the signed
 * Cart-Token for the surviving account session. It belongs in the core because
 * every storefront using the handoff has the same recovery requirement.
 */

defined( 'ABSPATH' ) || exit;

final class NVM_Account_Cart {
	private static $recovery_phase = 'unknown';
	/** The caller validates the token and holds the session/metadata transaction. */
	public static function login_session( int $owner, string $subject, int $expiration, bool $login ): array {
		return self::validated_cart( $owner, array(), array(
			'subject' => $subject, 'expiration' => $expiration, 'login' => $login,
		) );
	}

	public static function restore_for_owner( int $owner ): int {
		$previous = get_current_user_id();
		try {
			wp_set_current_user( $owner );
			return self::items( $owner );
		} finally {
			wp_set_current_user( $previous );
		}
	}

	public static function boot(): void {
		add_action( 'rest_api_init', array( self::class, 'register_route' ) );
	}

	public static function register_route(): void {
		register_rest_route(
			NVM_Headless_Bridge::REST_NS,
			'/account-cart-token',
			array(
				'methods'             => 'POST',
				'permission_callback' => array( 'NVM_Headless_Bridge', 'rest_permission' ),
				'callback'            => array( self::class, 'respond' ),
				'args'                => array(
					'auth' => array(
						'type'     => 'string',
						'required' => true,
					),
				),
			)
		);
	}

	public static function respond( WP_REST_Request $request ) {
		$utils = '\\Automattic\\WooCommerce\\StoreApi\\Utilities\\CartTokenUtils';

		if ( ! class_exists( $utils ) || ! class_exists( 'WC_Session_Handler' ) ) {
			return new WP_Error( 'nvm_unavailable', 'Store API unavailable.', array( 'status' => 503 ) );
		}

		$user_id = (int) wp_validate_auth_cookie( (string) $request->get_param( 'auth' ), 'logged_in' );

		NVM_Observation::bind_actor( $user_id );
		if ( $user_id < 1 ) {
			return new WP_Error( 'nvm_unauthenticated', 'Session expired.', array( 'status' => 401 ) );
		}

		$previous_user = get_current_user_id();
		$previous_phase = self::$recovery_phase;
		self::$recovery_phase = 'unknown';
		try {
			wp_set_current_user( $user_id );
			$count = self::items( $user_id );
		} catch ( Throwable $error ) {
			// Log no exception message, trace arguments, customer IDs or credentials.
			self::log_failure( $error );
			self::observe_failure( $error );
			// An unreadable or concurrently changed basket is never an empty basket.
			return new WP_Error( 'nvm_cart_unavailable', 'Account cart temporarily unavailable.', array( 'status' => 503 ) );
		} finally {
			wp_set_current_user( $previous_user );
			self::$recovery_phase = $previous_phase;
		}

		return rest_ensure_response(
			array(
				'cart_token'  => $utils::get_cart_token( (string) $user_id ),
				'items_count' => $count,
			)
		);
	}

	/** Server-only diagnostics; exception messages may contain customer data. */
	private static function log_failure( Throwable $error ): void {
		$reasons = array(
			'Ambiguous saved cart.' => 'ambiguous_saved_cart',
			'Saved cart changed during recovery.' => 'concurrent_cart_change',
			'Cart storage unavailable.' => 'storage_unavailable',
			'Unreadable cart storage.' => 'invalid_storage',
			'Unreadable cart line.' => 'invalid_line',
		);
		$source = str_replace( '\\', '/', $error->getFile() );
		$root = str_replace( '\\', '/', ABSPATH );
		$source = str_starts_with( $source, $root ) ? substr( $source, strlen( $root ) ) : basename( $source );
		error_log( wp_json_encode( array(
			'event' => 'nvm_account_cart_recovery_failed',
			'reason' => $reasons[$error->getMessage()] ?? 'unexpected_exception',
			'exception' => get_class( $error ),
			'source' => $source,
			'line' => $error->getLine(),
		) ) );
	}

	/** Contract section 13 row beside log_failure()'s line: a closed reason, never the message. */
	private static function observe_failure( Throwable $error ): void {
		// Same messages as log_failure(); any other throwable is an unexpected exception.
		$reasons = array(
			'Ambiguous saved cart.' => 'ambiguous',
			'Saved cart changed during recovery.' => 'concurrent',
			'Cart storage unavailable.' => 'storage',
			'Unreadable cart storage.' => 'invalid',
			'Unreadable cart line.' => 'invalid',
		);
		NVM_Observation::guard( static function () use ( $error, $reasons ) {
			if ( ! NVM_Observation::enabled() ) return;
			NVM_Observation::event( 'account.cart.recovery.failed', array_merge( array(
				'outcome' => 'failed', 'reason' => $reasons[$error->getMessage()] ?? 'exception', 'source' => 'bridge.cart', 'recovery_phase' => self::$recovery_phase,
			), method_exists( NVM_Observation::class, 'exception_fields' ) ? NVM_Observation::exception_fields( $error ) : array() ) );
		} );
	}

	private static function items( int $user_id ): int {
		global $wpdb;
		$table = $wpdb->prefix . 'woocommerce_sessions';
		// Match the token handler's database source, not the cookie handler's cache.
		self::$recovery_phase = 'session_read';
		$row = $wpdb->get_row( $wpdb->prepare( 'SELECT session_value FROM %i WHERE session_key = %s', $table, (string) $user_id ), ARRAY_A );
		self::require_database_read();
		if ( null !== $row ) {
			self::$recovery_phase = 'session_decode';
			$session = self::decode_array( $row['session_value'] );
			$lines = isset( $session['cart'] ) ? self::decode_array( $session['cart'] ) : array();
			// An existing session is authoritative, including an intentional clear.
			// Never use stale persistent metadata to fill an existing empty session.
			return empty( $lines ) ? 0 : self::validated_cart( $user_id, $session )['count'];
		}

		if ( ! apply_filters( 'woocommerce_persistent_cart_enabled', true ) ) {
			return 0;
		}
		// Match WooCommerce get_user_meta(): the oldest metadata row is canonical.
		// Recovery checks that same row's bytes before inserting a missing session.
		self::$recovery_phase = 'snapshot_read';
		$meta = $wpdb->get_results( $wpdb->prepare( 'SELECT umeta_id, meta_value FROM %i WHERE user_id = %d AND meta_key = %s ORDER BY umeta_id ASC', $wpdb->usermeta, $user_id, '_woocommerce_persistent_cart_' . get_current_blog_id() ), ARRAY_A );
		self::require_database_read();
		if ( empty( $meta ) ) {
			return 0;
		}
		self::$recovery_phase = 'snapshot_decode';
		$saved = self::decode_array( $meta[0]['meta_value'] );
		$lines = isset( $saved['cart'] ) ? self::decode_array( $saved['cart'] ) : array();
		if ( empty( $lines ) ) {
			return 0;
		}

		$cart = self::validated_cart( $user_id, array( 'cart' => $lines ) );
		// Woo's ordinary save is an unconditional upsert. Recovery must only INSERT:
		// a concurrent add, clear or checkout creating this row must always win.
		// Also require the saved metadata to still exist and be byte-identical.
		self::$recovery_phase = 'session_write';
		$inserted = $wpdb->query( $wpdb->prepare(
			'INSERT INTO %i (session_key, session_value, session_expiry) SELECT %s, %s, %d FROM %i WHERE umeta_id = %d AND BINARY meta_value = BINARY %s ON DUPLICATE KEY UPDATE session_key = session_key',
			$table, (string) $user_id, maybe_serialize( $cart['session'] ), \Automattic\WooCommerce\StoreApi\Utilities\CartTokenUtils::get_cart_token_expiration(),
			$wpdb->usermeta, (int) $meta[0]['umeta_id'], $meta[0]['meta_value']
		) );
		if ( 1 !== $inserted ) {
			throw new RuntimeException( 'Saved cart changed during recovery.' );
		}
		wp_cache_delete( WC_Cache_Helper::get_cache_prefix( WC_SESSION_CACHE_GROUP ) . $user_id, WC_SESSION_CACHE_GROUP );
		return $cart['count'];
	}

	private static function require_database_read(): void {
		global $wpdb;
		if ( $wpdb->last_error !== '' ) {
			throw new RuntimeException( 'Cart storage unavailable.' );
		}
	}

	private static function decode_array( $value ): array {
		$data = maybe_unserialize( $value );
		if ( ! is_array( $data ) ) {
			throw new RuntimeException( 'Unreadable cart storage.' );
		}
		return $data;
	}

	/** Run WooCommerce's loader without borrowing or leaving hooks on the request's cart. */
	private static function validated_cart( int $user_id, array $data, ?array $login = null ): array {
		global $wp_filter, $wp_actions, $wp_current_filter;
		if ( null === $login ) {
			self::$recovery_phase = 'cart_validate';
			$lines = self::decode_array( $data['cart'] );
			foreach ( $lines as $key => $line ) {
				if ( ! is_array( $line ) || ! isset( $line['key'], $line['product_id'], $line['variation_id'], $line['variation'], $line['quantity'] ) || $line['key'] !== $key || ! is_numeric( $line['quantity'] ) || ! is_array( $line['variation'] ) ) {
					throw new RuntimeException( 'Unreadable cart line.' );
				}
			}
		}
		$old_user = get_current_user_id();
		$old_session = WC()->session;
		$old_cart = WC()->cart;
		$old_customer = WC()->customer;
		$old_get = $_GET;
		$action_counts = $wp_actions;
		$filter_stack = $wp_current_filter;
		// WC_Cart registers request and shutdown hooks. Restore them even on failure,
		// so the temporary cart cannot later save into another customer's session.
		$hooks = array();
		foreach ( $wp_filter as $name => $hook ) {
			$hooks[$name] = clone $hook;
		}
		try {
			// Existing cart callbacks hold their own cart object but write through
			// WC()->session. Do not let them write into the temporary session.
			foreach ( $wp_filter as $name => $hook ) {
				foreach ( $hook->callbacks as $priority => $callbacks ) {
					foreach ( $callbacks as $callback ) {
						$fn = $callback['function'];
						if ( is_array( $fn ) && ( $fn[0] instanceof WC_Cart || $fn[0] instanceof WC_Cart_Session ) ) {
							remove_filter( $name, $fn, $priority );
						}
					}
				}
			}
			wp_set_current_user( $user_id );
			unset( $_GET['order_again'] );
			if ( null !== $login ) {
				// Transport adapter only: the caller already verified this Cart-Token.
				// Feed its session identity to Woo's cookie lifecycle without emitting a
				// checkout-host cookie on a server-to-server authentication response.
				WC()->session = new class( $login['subject'], $login['expiration'] ) extends WC_Session_Handler {
					private $held;
					public function __construct( $subject, $expiration ) {
						parent::__construct();
						$this->held = '' === $subject ? false : array( $subject, $expiration, $expiration, '' );
					}
					public function get_session_cookie() { return $this->held; }
					public function set_customer_session_cookie( $set ) { $this->_has_cookie = (bool) $set; }
					public function get_session( $id, $default = false ) {
						$value = parent::get_session( $id, $default );
						if ( '' !== $GLOBALS['wpdb']->last_error ) throw new RuntimeException( 'Cart storage unavailable.' );
						return $value;
					}
					public function export(): array { return $this->_data; }
				};
				WC()->cart = null;
				// Headless password authentication doesn't fire wp_login. Use Woo's
				// own login callback, then let its cart loader consume the merge flag.
				// A native-auth return has already fired it and must not repeat login.
				if ( $login['login'] ) {
					$user = wp_get_current_user();
					wc_user_logged_in( $user->user_login, $user );
					self::require_database_read();
				}
				WC()->session->init_session_cookie();
				self::$recovery_phase = 'customer_load';
				WC()->customer = new WC_Customer( $user_id, true );
				WC()->cart = new WC_Cart();
			} else {
				WC()->session = new class( $user_id, $data ) extends WC_Session {
					public function __construct( $id, $data ) { $this->_customer_id = (string) $id; $this->_data = $data; }
					public function has_session() { return true; }
					public function export(): array { return $this->_data; }
				};
				self::$recovery_phase = 'customer_load';
				WC()->customer = new WC_Customer( $user_id );
				// Recovery validates an already resolved basket. It is not another
				// login and must not re-merge saved lines or write temporary metadata.
				add_filter( 'woocommerce_persistent_cart_enabled', '__return_false', PHP_INT_MAX );
				add_filter( 'get_user_metadata', static function ( $value, $id, $key ) use ( $user_id ) {
					return (int) $id === $user_id && $key === '_woocommerce_load_saved_cart_after_login' ? false : $value;
				}, PHP_INT_MAX, 3 );
				// Recovery needs validated lines, not a quote. The real login and Store
				// API carts still calculate totals through their normal Woo hooks.
				self::$recovery_phase = 'cart_construct';
				WC()->cart = new class extends WC_Cart {
					public function calculate_totals() {}
				};
			}
			self::$recovery_phase = 'cart_load';
			$loader = new WC_Cart_Session( WC()->cart );
			$loader->get_cart_from_session();
			self::$recovery_phase = 'cart_export';
			// set_session() emits woocommerce_cart_updated for a business update.
			// Recovery only exports validated lines below; keep its temporary cart
			// out of capture listeners and retain the supplied session/coupon data.
			if ( null !== $login ) $loader->set_session();
			if ( null !== $login ) WC()->customer->save();
			$session = WC()->session->export();
			// The Store API/native checkout recalculates in its own request context.
			unset( $session['cart_totals'] );
			// Retain an explicit empty cart after Woo removes invalid saved products.
			$session['cart'] = maybe_serialize( $loader->get_cart_for_session() );
			return array(
				'session' => $session, 'count' => WC()->cart->get_cart_contents_count(),
				'persistent_enabled' => null !== $login && apply_filters( 'woocommerce_persistent_cart_enabled', true ),
			);
		} finally {
			$wp_filter = $hooks;
			// Woo's lazy cart loader also consults did_action(). Temporary validation
			// must not tell a later real cart that it has already been loaded.
			$wp_actions = $action_counts;
			$wp_current_filter = $filter_stack;
			WC()->session = $old_session;
			WC()->cart = $old_cart;
			WC()->customer = $old_customer;
			$_GET = $old_get;
			wp_set_current_user( $old_user );
		}
	}
}
