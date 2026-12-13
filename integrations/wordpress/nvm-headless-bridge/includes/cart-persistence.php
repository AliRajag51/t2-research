<?php
/** Durable WooCommerce account baskets for Store API token sessions. */
defined( 'ABSPATH' ) || exit;

final class NVM_Cart_Persistence {
	/** Original stored lines before Woo validates them or plugins amend the cart. */
	private static $loaded;

	public static function enabled(): bool {
		return (bool) apply_filters( 'nvm_bridge_cart_persistence_enabled',
			'yes' === get_option( 'nvm_bridge_cart_persistence_enabled', 'no' ) );
	}

	public static function boot(): void {
		if ( ! self::enabled() ) return;
		add_filter( 'rest_pre_dispatch', array( self::class, 'restore' ), 5, 3 );
		add_filter( 'rest_request_after_callbacks', array( self::class, 'persist' ), PHP_INT_MAX, 3 );
		add_action( 'woocommerce_cart_loaded_from_session', array( self::class, 'loaded' ), PHP_INT_MIN, 1 );
	}

	public static function loaded( $cart ): void {
		if ( ! $cart instanceof WC_Cart || ! WC()->session ) return;
		if ( null === self::$loaded ) self::$loaded = new SplObjectStorage();
		$data = WC()->session->get( 'cart', array() );
		self::$loaded[$cart] = is_array( $data ) ? $data : array();
	}

	/** Authentication already succeeded. Attachment failure must not undo it. */
	public static function attach( int $user_id, string $token, bool $login = true ): string {
		global $wpdb;
		$in_transaction = false;
		$subject = '';
		$stage = 'validate';
		try {
			$utils = '\\Automattic\\WooCommerce\\StoreApi\\Utilities\\CartTokenUtils';
			if ( ! class_exists( $utils ) || ! method_exists( $utils, 'validate_cart_token' ) ) {
				self::observe( 'cart.persistence.attach', array( 'outcome' => 'skipped', 'reason' => 'unsupported' ) );
				return $token;
			}
			if ( '' !== $token ) {
				if ( ! $utils::validate_cart_token( $token ) ) {
					self::observe( 'cart.persistence.attach', array( 'outcome' => 'skipped', 'reason' => 'invalid' ) );
					return $token;
				}
				$payload = $utils::get_cart_token_payload( $token );
				$subject = (string) ( $payload['user_id'] ?? '' );
				if ( '' === $subject || ( ctype_digit( $subject ) && (int) $subject !== $user_id ) ) {
					// A token that names no session cannot be attached; one naming another account is not this basket.
					self::observe( 'cart.persistence.attach', array( 'outcome' => 'skipped', 'reason' => '' === $subject ? 'invalid' : 'ownership' ) );
					return $token;
				}
			}
			self::query( 'START TRANSACTION' );
			$in_transaction = true;
			$stage = 'snapshot';
			// Lock storage, not basket precedence. Woo's session handler migrates the
			// guest and its cart loader owns saved-cart merging and product hooks.
			self::session( (string) $user_id, true );
			if ( '' !== $subject && $subject !== (string) $user_id ) self::session( $subject, true );
			self::lock_saved( $user_id );
			self::forget_cache( $user_id, $subject );
			$stage = 'native_login';
			$validated = NVM_Account_Cart::login_session( $user_id, $subject,
				(int) ( $payload['exp'] ?? $utils::get_cart_token_expiration() ), $login );
			$data = $validated['session'];
			$data['nvm_cart_persistence_schema'] = 1;
			$stage = 'save_session';
			self::write_session( $user_id, $data, $utils::get_cart_token_expiration() );
			$stage = 'save_snapshot';
			if ( $validated['persistent_enabled'] ) self::write_saved( $user_id, self::lines( $data ) );
			self::query( 'COMMIT' );
			$in_transaction = false;
			self::forget_cache( $user_id, $subject );
			$attached = $utils::get_cart_token( (string) $user_id );
			self::observe( 'cart.persistence.attach', array( 'outcome' => 'ok', 'reason' => '' === $token ? 'missing' : 'none' ) );
			return $attached;
		} catch ( Throwable $error ) {
			if ( $in_transaction ) $wpdb->query( 'ROLLBACK' );
			self::forget_cache( $user_id, $subject );
			self::log_failure( 'attachment_failed', $stage );
			self::observe( 'cart.persistence.attach', array( 'outcome' => 'failed', 'stage' => $stage ) );
			return $token;
		}
	}

	/** Recover before Store API initializes a valid account token's missing row. */
	public static function restore( $response, $server, WP_REST_Request $request ) {
		if ( null !== $response || ! self::cart_request( $request ) ) return $response;
		$owner = self::owner( $request );
		if ( ! $owner ) return $response;
		try {
			global $wpdb;
			$exists = $wpdb->get_var( $wpdb->prepare( 'SELECT 1 FROM %i WHERE session_key = %s', $wpdb->prefix . 'woocommerce_sessions', (string) $owner ) );
			self::require_read();
			if ( null === $exists ) {
				NVM_Account_Cart::restore_for_owner( $owner );
				self::observe( 'cart.persistence.restore', array( 'outcome' => 'ok' ), $request );
			}
		} catch ( Throwable $error ) {
			self::log_failure( 'restore_failed' );
			self::observe( 'cart.persistence.restore', array( 'outcome' => 'failed', 'stage' => 'restore', 'status' => 503, 'error_code' => 'unavailable' ), $request );
			return self::unavailable();
		}
		return $response;
	}

	/** Commit the final Store API basket and native persistent cart together. */
	public static function persist( $response, $handler, WP_REST_Request $request ) {
		if ( ! self::cart_request( $request ) ||
			is_wp_error( $response ) || rest_ensure_response( $response )->get_status() >= 300 ) return $response;
		$owner = self::owner( $request );
		if ( ! $owner ) return $response;
		global $wpdb;
		$in_transaction = false;
		$stage = 'owner';
		try {
			if ( ! self::persistent_enabled( $owner ) ) {
				self::observe( 'cart.persistence.write', array( 'outcome' => 'skipped', 'reason' => 'disabled' ), $request );
				return $response;
			}
			if ( ! WC()->session || ! WC()->cart || (string) WC()->session->get_customer_id() !== (string) $owner ) {
				throw new RuntimeException( 'cart_owner_mismatch' );
			}
			$cart_session = new WC_Cart_Session( WC()->cart );
			$lines = $cart_session->get_cart_for_session();
			if ( in_array( $request->get_method(), array( 'GET', 'HEAD' ), true ) &&
				1 === WC()->session->get( 'nvm_cart_persistence_schema' ) &&
				self::$loaded && self::$loaded->offsetExists( WC()->cart ) && self::$loaded[WC()->cart] == $lines ) {
				self::observe( 'cart.persistence.write', array( 'outcome' => 'skipped', 'reason' => 'unchanged' ), $request );
				return $response;
			}
			self::query( 'START TRANSACTION' );
			$in_transaction = true;
			// save_data uses WooCommerce's own serializer and marks the session clean,
			// so shutdown cannot later overwrite this committed basket with old data.
			WC()->session->set( 'cart', $lines );
			WC()->session->set( 'nvm_cart_persistence_schema', 1 );
			$stage = 'save_session';
			WC()->session->save_data();
			self::require_read();
			$stored = self::session( (string) $owner, true );
			if ( null === $stored ) throw new RuntimeException( 'missing_account_session' );
			$stage = 'save_snapshot';
			self::write_saved( $owner, self::lines( $stored ) );
			self::query( 'COMMIT' );
			$in_transaction = false;
			self::forget_cache( $owner );
			self::observe( 'cart.persistence.write', array( 'outcome' => 'ok' ), $request );
		} catch ( Throwable $error ) {
			if ( $in_transaction ) $wpdb->query( 'ROLLBACK' );
			self::forget_cache( $owner );
			self::log_failure( 'write_failed', $stage );
			// The client gets this 503 although the callback's wp.rest.completed row already said 200.
			self::observe( 'cart.persistence.write', array( 'outcome' => 'failed', 'stage' => $stage, 'status' => 503, 'error_code' => 'unavailable' ), $request );
			// A failed durable write is ambiguous to the client, never a successful
			// empty cart or permission to replay an addition.
			return self::unavailable();
		}
		return $response;
	}

	private static function cart_request( WP_REST_Request $request ): bool {
		return (bool) preg_match( '#^/wc/store/v[0-9]+/cart(?:/|$)#', $request->get_route() );
	}

	/** Token requests have no WP cookie; evaluate Woo's filter for their owner. */
	private static function persistent_enabled( int $owner ): bool {
		$previous = get_current_user_id();
		try {
			wp_set_current_user( $owner );
			return (bool) apply_filters( 'woocommerce_persistent_cart_enabled', true );
		} finally {
			wp_set_current_user( $previous );
		}
	}

	private static function owner( WP_REST_Request $request ): int {
		$utils = '\\Automattic\\WooCommerce\\StoreApi\\Utilities\\CartTokenUtils';
		$token = (string) $request->get_header( 'cart-token' );
		if ( '' === $token || ! class_exists( $utils ) || ! $utils::validate_cart_token( $token ) ) return 0;
		$payload = $utils::get_cart_token_payload( $token );
		$subject = (string) ( $payload['user_id'] ?? '' );
		return ctype_digit( $subject ) && (int) $subject > 0 ? (int) $subject : 0;
	}

	private static function session( string $subject, bool $lock = false ): ?array {
		global $wpdb;
		$sql = $wpdb->prepare( 'SELECT session_value FROM %i WHERE session_key = %s', $wpdb->prefix . 'woocommerce_sessions', $subject );
		$row = $wpdb->get_row( $sql . ( $lock ? ' FOR UPDATE' : '' ), ARRAY_A );
		self::require_read();
		return null === $row ? null : self::decode( $row['session_value'] );
	}

	private static function lines( array $session ): array {
		return isset( $session['cart'] ) ? self::decode( $session['cart'] ) : array();
	}

	private static function lock_saved( int $owner ): void {
		global $wpdb;
		$wpdb->get_col( $wpdb->prepare( 'SELECT umeta_id FROM %i WHERE user_id = %d AND meta_key = %s ORDER BY umeta_id ASC FOR UPDATE',
			$wpdb->usermeta, $owner, '_woocommerce_persistent_cart_' . get_current_blog_id() ) );
		self::require_read();
	}

	private static function write_session( int $owner, array $data, int $expiration ): void {
		global $wpdb;
		self::query( $wpdb->prepare( 'INSERT INTO %i (session_key, session_value, session_expiry) VALUES (%s, %s, %d) ON DUPLICATE KEY UPDATE session_value = VALUES(session_value), session_expiry = VALUES(session_expiry)',
			$wpdb->prefix . 'woocommerce_sessions', (string) $owner, maybe_serialize( $data ), $expiration ) );
	}

	private static function write_saved( int $owner, array $lines ): void {
		global $wpdb;
		$key = '_woocommerce_persistent_cart_' . get_current_blog_id();
		$rows = $wpdb->get_col( $wpdb->prepare( 'SELECT umeta_id FROM %i WHERE user_id = %d AND meta_key = %s ORDER BY umeta_id ASC FOR UPDATE', $wpdb->usermeta, $owner, $key ) );
		self::require_read();
		$value = maybe_serialize( array( 'cart' => $lines ) );
		if ( $rows ) {
			self::query( $wpdb->prepare( 'UPDATE %i SET meta_value = %s WHERE user_id = %d AND meta_key = %s', $wpdb->usermeta, $value, $owner, $key ) );
		} elseif ( false === $wpdb->insert( $wpdb->usermeta, array( 'user_id' => $owner, 'meta_key' => $key, 'meta_value' => $value ) ) ) {
			throw new RuntimeException( 'cart_storage_unavailable' );
		}
	}

	private static function decode( $value ): array {
		$data = maybe_unserialize( $value );
		if ( ! is_array( $data ) ) throw new RuntimeException( 'invalid_cart_storage' );
		return $data;
	}

	private static function query( string $sql ): void {
		global $wpdb;
		if ( false === $wpdb->query( $sql ) ) throw new RuntimeException( 'cart_storage_unavailable' );
	}

	private static function require_read(): void {
		global $wpdb;
		if ( '' !== $wpdb->last_error ) throw new RuntimeException( 'cart_storage_unavailable' );
	}

	private static function forget_cache( int $owner, string $subject = '' ): void {
		wp_cache_delete( $owner, 'user_meta' );
		if ( class_exists( 'WC_Cache_Helper' ) ) {
			wp_cache_delete( WC_Cache_Helper::get_cache_prefix( WC_SESSION_CACHE_GROUP ) . $owner, WC_SESSION_CACHE_GROUP );
			if ( '' !== $subject && $subject !== (string) $owner ) {
				wp_cache_delete( WC_Cache_Helper::get_cache_prefix( WC_SESSION_CACHE_GROUP ) . $subject, WC_SESSION_CACHE_GROUP );
			}
		}
	}

	private static function log_failure( string $reason, string $stage = 'restore' ): void {
		error_log( wp_json_encode( array( 'event' => 'nvm_cart_persistence_failed', 'reason' => $reason, 'stage' => $stage ) ) );
	}

	/**
	 * Contract section 13 row beside log_failure()'s line, written only outside this
	 * class's transactions. The adapter guards it, so it cannot change a result; when
	 * the adapter is not loaded it writes nothing.
	 */
	private static function observe( string $event, array $fields, ?WP_REST_Request $request = null ): void {
		if ( ! class_exists( 'NVM_Observation', false ) ) return;
		$fields['source'] = 'bridge.cart';
		if ( null === $request ) NVM_Observation::event( $event, $fields );
		else NVM_Observation::request_event( $request, $event, $fields );
	}

	private static function unavailable(): WP_Error {
		return new WP_Error( 'nvm_cart_persistence_unavailable', 'Your basket could not be saved. Check the cart before trying again.', array( 'status' => 503 ) );
	}
}
