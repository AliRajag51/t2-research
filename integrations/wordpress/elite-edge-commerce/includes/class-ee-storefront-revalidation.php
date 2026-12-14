<?php
/**
 * Storefront revalidation: tell the storefront a product changed.
 *
 * The storefront caches its catalogue for an hour and prerenders the shop and
 * product pages on the same clock. Without a nudge from here, a stock change
 * or a price edit shows up whenever that hour happens to end. This module is
 * the nudge: one signed POST per changed product to
 * `{storefront}/api/webhooks/woocommerce`, carrying the storefront key so the
 * handler can expire exactly `product:<key>` and `public:catalog`.
 *
 * Nothing is sent from the request that made the change. A product save fires
 * half a dozen hooks and an order deducts stock for every line, so each event
 * is collapsed to one scheduled job per product key inside a ten second
 * window. The job is scheduled for just after the window closes (the trailing
 * edge), so it runs after every change it covers; a change after the window
 * opens a new one. A delivery that fails is retried once, thirty seconds
 * later, with the same delivery id and body, and its outcome is kept on the
 * admin screen. Nothing is queued until the storefront URL and the secret are
 * both set. The secret is never logged.
 *
 * Jobs go to Action Scheduler, which WooCommerce ships. Without it they go to
 * WP-Cron, which also runs them on a later request, never this one.
 *
 * `wp ee-commerce refresh` and the admin button remain for a manual or bulk
 * push, such as after an import. A bulk push is one `ee.catalog` delivery,
 * not one per product: every product delivery expires the whole catalogue,
 * so a delivery per product meant a full catalogue read per product.
 *
 * Three more topics name whole cache families rather than one product:
 * `ee.reviews` (a product review approved, edited, unapproved or deleted),
 * `ee.content` (a blog post published, updated or withdrawn) and
 * `ee.catalog` (a product category changed, or the bulk push). Each is
 * collapsed on the trailing edge: the first change schedules one delivery
 * thirty seconds out, and every change inside that window rides on it.
 */

defined( 'ABSPATH' ) || exit;

final class EE_Storefront_Revalidation {

	const OPTION_URL    = 'ee_storefront_url';
	const OPTION_SECRET = 'ee_storefront_webhook_secret';
	const OPTION_LAST   = 'ee_storefront_revalidation_last';
	const HOOK_SEND     = 'ee_storefront_revalidate';
	const GROUP         = 'elite-edge-commerce';
	const TOPIC         = 'ee.product';
	const PATH          = '/api/webhooks/woocommerce';
	const TIMEOUT       = 5;
	const DEDUPE        = 10;
	const RETRY_DELAY   = 30;
	const ADMIN_PAGE    = 'ee-storefront-sync';
	const ACTION_SAVE   = 'ee_storefront_sync_save';
	const ACTION_TEST   = 'ee_storefront_sync_test';
	const ACTION_ALL    = 'ee_storefront_sync_all';
	const REASONS       = array( 'stock', 'price', 'save' );
	const HOOK_TOPIC    = 'ee_storefront_revalidate_topic';
	const TOPICS        = array( 'ee.reviews', 'ee.content', 'ee.catalog' );
	const TOPIC_REASONS = array( 'review', 'post', 'category', 'refresh' );
	const TOPIC_WINDOW  = 30;

	public static function boot(): void {
		// Saves, from any editor, import or REST client. A variation reports
		// under its parent, since the storefront keys on the parent.
		foreach ( array(
			'woocommerce_update_product',
			'woocommerce_new_product',
			'woocommerce_update_product_variation',
			'woocommerce_new_product_variation',
		) as $event ) {
			add_action( $event, array( self::class, 'on_save' ), 10, 1 );
		}

		// Stock levels arrive with the object; stock status with the id.
		add_action( 'woocommerce_product_set_stock', array( self::class, 'on_stock_object' ), 10, 1 );
		add_action( 'woocommerce_variation_set_stock', array( self::class, 'on_stock_object' ), 10, 1 );
		add_action( 'woocommerce_product_set_stock_status', array( self::class, 'on_stock_id' ), 10, 1 );
		add_action( 'woocommerce_variation_set_stock_status', array( self::class, 'on_stock_id' ), 10, 1 );

		// The one moment the changed props are still listed, so a price edit
		// can say "price" rather than "save".
		add_action( 'woocommerce_product_object_updated_props', array( self::class, 'on_updated_props' ), 10, 2 );

		add_action( 'wp_trash_post', array( self::class, 'on_trash' ), 10, 1 );
		add_action( 'untrashed_post', array( self::class, 'on_trash' ), 10, 1 );

		add_action( self::HOOK_SEND, array( self::class, 'deliver' ), 10, 5 );

		// Product reviews: the storefront shows approved ones only, so only a
		// change into or out of "approved" is news.
		// `wp_insert_comment` rather than `comment_post`: Elite Edge Reviews
		// enters reviews with wp_insert_comment(), which never fires the latter.
		add_action( 'wp_insert_comment', array( self::class, 'on_comment_insert' ), 10, 2 );
		add_action( 'edit_comment', array( self::class, 'on_comment_edit' ), 10, 1 );
		add_action( 'transition_comment_status', array( self::class, 'on_comment_status' ), 10, 3 );
		add_action( 'delete_comment', array( self::class, 'on_comment_delete' ), 10, 2 );

		// Blog posts, as they enter, change within or leave "publish".
		add_action( 'transition_post_status', array( self::class, 'on_post_status' ), 10, 3 );

		// Product categories: the header menu and the category pages.
		foreach ( array( 'created_product_cat', 'edited_product_cat', 'delete_product_cat' ) as $event ) {
			add_action( $event, array( self::class, 'on_category' ), 10, 0 );
		}

		add_action( self::HOOK_TOPIC, array( self::class, 'deliver_topic' ), 10, 4 );

		add_action( 'admin_menu', array( self::class, 'admin_menu' ), 61 );
		add_action( 'admin_post_' . self::ACTION_SAVE, array( self::class, 'handle_save' ) );
		add_action( 'admin_post_' . self::ACTION_TEST, array( self::class, 'handle_test' ) );
		add_action( 'admin_post_' . self::ACTION_ALL, array( self::class, 'handle_all' ) );
	}

	/* ---------------------------------------------------------------- Events */

	/** @param int|string $product_id */
	public static function on_save( $product_id ): void {
		self::queue( (int) $product_id, 'save' );
	}

	/** @param mixed $product A WC_Product. */
	public static function on_stock_object( $product ): void {
		if ( $product instanceof WC_Product ) {
			self::queue( $product->get_id(), 'stock' );
		}
	}

	/** @param int|string $product_id */
	public static function on_stock_id( $product_id ): void {
		self::queue( (int) $product_id, 'stock' );
	}

	/**
	 * @param mixed $product       A WC_Product about to be saved.
	 * @param mixed $updated_props Prop names the data store just wrote.
	 */
	public static function on_updated_props( $product, $updated_props ): void {
		if ( ! $product instanceof WC_Product || ! is_array( $updated_props ) ) {
			return;
		}
		$price_props = array( 'price', 'regular_price', 'sale_price', 'date_on_sale_from', 'date_on_sale_to' );
		if ( array_intersect( $price_props, $updated_props ) ) {
			self::queue( $product->get_id(), 'price' );
		}
	}

	/** @param int|string $post_id */
	public static function on_trash( $post_id ): void {
		if ( 'product' === get_post_type( (int) $post_id ) ) {
			self::queue( (int) $post_id, 'save' );
		}
	}

	/**
	 * @param int|string $comment_id
	 * @param mixed      $comment    The new WP_Comment.
	 */
	public static function on_comment_insert( $comment_id, $comment = null ): void {
		$comment = $comment instanceof WP_Comment ? $comment : get_comment( (int) $comment_id );
		if ( $comment instanceof WP_Comment && '1' === (string) $comment->comment_approved && self::is_product_review( $comment ) ) {
			self::queue_topic( 'ee.reviews', 'review' );
		}
	}

	/** @param int|string $comment_id */
	public static function on_comment_edit( $comment_id ): void {
		if ( 'approved' === wp_get_comment_status( (int) $comment_id ) && self::is_product_review( get_comment( (int) $comment_id ) ) ) {
			self::queue_topic( 'ee.reviews', 'review' );
		}
	}

	/**
	 * @param string $new_status
	 * @param string $old_status
	 * @param mixed  $comment    A WP_Comment.
	 */
	public static function on_comment_status( $new_status, $old_status, $comment ): void {
		if ( ( 'approved' === $new_status || 'approved' === $old_status ) && self::is_product_review( $comment ) ) {
			self::queue_topic( 'ee.reviews', 'review' );
		}
	}

	/**
	 * @param int|string $comment_id
	 * @param mixed      $comment    A WP_Comment, still in the database.
	 */
	public static function on_comment_delete( $comment_id, $comment = null ): void {
		$comment = $comment instanceof WP_Comment ? $comment : get_comment( (int) $comment_id );
		if ( $comment instanceof WP_Comment && '1' === (string) $comment->comment_approved && self::is_product_review( $comment ) ) {
			self::queue_topic( 'ee.reviews', 'review' );
		}
	}

	/** @param mixed $comment */
	private static function is_product_review( $comment ): bool {
		return $comment instanceof WP_Comment && 'product' === get_post_type( (int) $comment->comment_post_ID );
	}

	/**
	 * @param string $new_status
	 * @param string $old_status
	 * @param mixed  $post       A WP_Post.
	 */
	public static function on_post_status( $new_status, $old_status, $post ): void {
		if ( $post instanceof WP_Post && 'post' === $post->post_type && ( 'publish' === $new_status || 'publish' === $old_status ) ) {
			self::queue_topic( 'ee.content', 'post' );
		}
	}

	public static function on_category(): void {
		self::queue_topic( 'ee.catalog', 'category' );
	}

	/* ----------------------------------------------------------------- Queue */

	/**
	 * Resolve the parent, collapse to one job per key per ten seconds, and
	 * schedule the send for the trailing edge of that window.
	 *
	 * The window is a transient keyed on the storefront key. The first reason
	 * inside the window is the one delivered; a stock change followed by a
	 * save within ten seconds reaches the storefront once, after both, which
	 * expires the same cache tags either way. A key override changed inside
	 * the window is a second key, so each key gets its own delivery.
	 */
	public static function queue( int $product_id, string $reason ): void {
		if ( $product_id < 1 || ! self::ready() || ! function_exists( 'wc_get_product' ) ) {
			return;
		}

		$product = wc_get_product( $product_id );
		if ( ! $product instanceof WC_Product ) {
			return;
		}
		if ( $product->is_type( 'variation' ) ) {
			$product = wc_get_product( $product->get_parent_id() );
			if ( ! $product instanceof WC_Product ) {
				return;
			}
		}

		$key = EE_Product_Contract::key_for( $product );
		if ( '' === $key ) {
			return;
		}

		$window = 'ee_reval_' . md5( $key );
		if ( false !== get_transient( $window ) ) {
			self::observe('revalidation.collapsed', array('outcome' => 'collapsed'));
			return;
		}
		self::observe('revalidation.queued', array('outcome' => 'queued'));
		set_transient( $window, $reason, self::DEDUPE );

		self::schedule( self::trailing( self::DEDUPE ), self::HOOK_SEND, array( $key, $product->get_id(), $reason, 0, self::delivery_id() ) );
	}

	/**
	 * One delivery for a whole cache family, on the trailing edge of a thirty
	 * second window: the first change schedules it, every later change inside
	 * the window is already covered by it, and it runs after all of them.
	 */
	public static function queue_topic( string $topic, string $reason ): void {
		if ( ! in_array( $topic, self::TOPICS, true ) || ! self::ready() ) {
			return;
		}
		$window = 'ee_reval_t_' . md5( $topic );
		if ( false !== get_transient( $window ) ) {
			self::observe('revalidation.collapsed', array('outcome' => 'collapsed'));
			return;
		}
		self::observe('revalidation.queued', array('outcome' => 'queued'));
		set_transient( $window, $reason, self::TOPIC_WINDOW );
		self::enqueue_topic( $topic, $reason, self::trailing( self::TOPIC_WINDOW ) );
	}

	private static function enqueue_topic( string $topic, string $reason, int $delay ): void {
		self::schedule( $delay, self::HOOK_TOPIC, array( $topic, $reason, 0, self::delivery_id() ) );
	}

	/**
	 * The delay that puts a job past its window. A transient of `$window`
	 * seconds still answers during its last whole second, so a change in that
	 * second rides on the job; one second more means the job cannot have
	 * started by then.
	 */
	private static function trailing( int $window ): int {
		return $window + 1;
	}

	/**
	 * Run `$hook` with `$args` in `$delay` seconds, on a later request. Action
	 * Scheduler when it is there (WooCommerce ships it); WP-Cron otherwise,
	 * which spawns its own request. Never a send inside this one.
	 */
	private static function schedule( int $delay, string $hook, array $args ): void {
		self::observe('revalidation.scheduled', array('outcome' => 'queued'));
		if ( function_exists( 'as_schedule_single_action' ) ) {
			as_schedule_single_action( time() + $delay, $hook, $args, self::GROUP );
			return;
		}
		wp_schedule_single_event( time() + $delay, $hook, $args );
	}

	/** Unique per queued delivery and reused by its retry, so the storefront can drop a duplicate. */
	private static function delivery_id(): string {
		return 'ee-' . bin2hex( random_bytes( 12 ) );
	}

	/* -------------------------------------------------------------- Delivery */

	/**
	 * The Action Scheduler job. Sends once; on failure schedules one retry.
	 *
	 * @param string $key
	 * @param int    $product_id
	 * @param string $reason
	 * @param int    $attempt     0 for the first send, 1 for the retry.
	 * @param string $delivery_id Stable across the retry.
	 */
	public static function deliver( $key, $product_id = 0, $reason = 'save', $attempt = 0, $delivery_id = '' ): void {
		$key         = (string) $key;
		$product_id  = (int) $product_id;
		$reason      = in_array( (string) $reason, self::REASONS, true ) ? (string) $reason : 'save';
		$attempt     = (int) $attempt;
		$delivery_id = '' !== (string) $delivery_id ? (string) $delivery_id : self::delivery_id();

		$result = self::send( $key, $product_id, $reason, $delivery_id );
		self::record( $result );

		if ( $result['ok'] || ! empty( $result['skipped'] ) || $attempt >= 1 ) {
			return;
		}

		// The same delivery id and body, so a storefront that did act on the
		// first attempt recognises the retry as a duplicate.
		self::observe('revalidation.retry', array('outcome' => 'retry', 'attempt' => 1));
		self::schedule( self::RETRY_DELAY, self::HOOK_SEND, array( $key, $product_id, $reason, 1, $delivery_id ) );
	}

	/**
	 * The Action Scheduler job for a family topic. Sends once; on failure
	 * schedules one retry, exactly as `deliver` does.
	 *
	 * @param string $topic
	 * @param string $reason
	 * @param int    $attempt     0 for the first send, 1 for the retry.
	 * @param string $delivery_id Stable across the retry.
	 */
	public static function deliver_topic( $topic, $reason = 'refresh', $attempt = 0, $delivery_id = '' ): void {
		$topic = (string) $topic;
		if ( ! in_array( $topic, self::TOPICS, true ) ) {
			return;
		}
		$reason      = in_array( (string) $reason, self::TOPIC_REASONS, true ) ? (string) $reason : 'refresh';
		$attempt     = (int) $attempt;
		$delivery_id = '' !== (string) $delivery_id ? (string) $delivery_id : self::delivery_id();

		$result = self::send_topic( $topic, $reason, $delivery_id );
		self::record( $result );

		if ( $result['ok'] || ! empty( $result['skipped'] ) || $attempt >= 1 ) {
			return;
		}

		self::observe('revalidation.retry', array('outcome' => 'retry', 'attempt' => 1));
		self::schedule( self::RETRY_DELAY, self::HOOK_TOPIC, array( $topic, $reason, 1, $delivery_id ) );
	}

	/**
	 * One signed `ee.product` POST.
	 *
	 * @return array{ok:bool, status:int, error:string, key:string, reason:string, at:string, skipped?:string}
	 */
	public static function send( string $key, int $product_id, string $reason, string $delivery_id = '' ): array {
		$body = (string) wp_json_encode(
			array(
				'id'     => $product_id,
				'key'    => $key,
				'reason' => $reason,
			)
		);
		return self::post( self::TOPIC, 'product', $key, $reason, $body, $delivery_id );
	}

	/**
	 * One signed POST for a family topic. The summary's `key` names the topic.
	 *
	 * @return array{ok:bool, status:int, error:string, key:string, reason:string, at:string, skipped?:string}
	 */
	public static function send_topic( string $topic, string $reason, string $delivery_id = '' ): array {
		$body = (string) wp_json_encode( array( 'reason' => $reason ) );
		return self::post( $topic, 'store', $topic, $reason, $body, $delivery_id );
	}

	/**
	 * One signed POST.
	 *
	 * The signature is what WooCommerce's own webhooks send: base64 of an
	 * HMAC-SHA256 over the raw body, so the storefront verifies both with the
	 * same code. The topic header is how it tells this payload from a native
	 * `product.updated` one.
	 *
	 * @return array{ok:bool, status:int, error:string, key:string, reason:string, at:string, skipped?:string}
	 */
	private static function post( string $topic, string $resource, string $key, string $reason, string $body, string $delivery_id ): array {
		$config  = self::config();
		$summary = array(
			'ok'     => false,
			'status' => 0,
			'error'  => '',
			'key'    => $key,
			'reason' => $reason,
			'at'     => gmdate( 'c' ),
		);

		if ( '' === $config['url'] ) {
			self::observe('revalidation.skipped', array('topic' => $topic, 'outcome' => 'skipped', 'reason' => 'not_configured'));
			$summary['skipped'] = 'no_url';
			return $summary;
		}
		if ( '' === $config['secret'] ) {
			// An unsigned delivery is refused with 401 by the storefront, so
			// sending it would only burn a retry. Say why instead.
			self::observe('revalidation.skipped', array('topic' => $topic, 'outcome' => 'skipped', 'reason' => 'not_configured'));
			$summary['skipped'] = 'no_secret';
			$summary['error']   = 'No webhook secret is set.';
			return $summary;
		}

		$signature   = base64_encode( hash_hmac( 'sha256', $body, $config['secret'], true ) );
		$delivery_id = '' !== $delivery_id ? $delivery_id : self::delivery_id();

		$response = wp_remote_post(
			$config['url'] . self::PATH,
			array(
				'timeout'     => self::TIMEOUT,
				'redirection' => 0,
				'blocking'    => true,
				'headers'     => array(
					'Content-Type'             => 'application/json',
					'Accept'                   => 'application/json',
					'User-Agent'               => 'EliteEdgeCommerce/' . EE_Commerce::VERSION . ' (+' . home_url( '/' ) . ')',
					'X-WC-Webhook-Source'      => home_url( '/' ),
					'X-WC-Webhook-Topic'       => $topic,
					'X-WC-Webhook-Resource'    => $resource,
					'X-WC-Webhook-Event'       => 'ee',
					'X-WC-Webhook-Signature'   => $signature,
					'X-WC-Webhook-ID'          => $delivery_id,
					'X-WC-Webhook-Delivery-ID' => $delivery_id,
				),
				'body'        => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			$summary['error'] = 'Native HTTP transport failed.';
			self::observe('revalidation.delivery', array('topic' => $topic, 'outcome' => 'failed', 'reason' => 'network'));
			return $summary;
		}

		$status            = (int) wp_remote_retrieve_response_code( $response );
		$summary['status'] = $status;

		if ( $status >= 200 && $status < 300 ) {
			self::observe('revalidation.delivery', array('topic' => $topic, 'status' => $status, 'outcome' => 'ok'));
			$summary['ok'] = true;
			return $summary;
		}

		$summary['error'] = self::explain( $status );
		self::observe('revalidation.delivery', array('topic' => $topic, 'status' => $status, 'outcome' => $status >= 500 ? 'failed' : 'refused', 'reason' => 'http'));

		return $summary;
	}

	private static function explain( int $status ): string {
		switch ( $status ) {
			case 401:
				return 'The secret does not match WOOCOMMERCE_WEBHOOK_SECRET on the storefront.';
			case 404:
				return 'The storefront has no /api/webhooks/woocommerce route at this URL.';
			case 413:
				return 'The storefront refused the payload size.';
			default:
				return 'Unexpected status from the storefront.';
		}
	}

	private static function observe( string $event, array $fields = array() ): void {
		if ( class_exists('EE_Observation', false) ) EE_Observation::event($event, array_merge(array('source' => 'commerce.revalidation'), $fields));
	}

	/** @param array<string, mixed> $summary */
	private static function record( array $summary ): void {
		update_option( self::OPTION_LAST, $summary, false );
	}

	/* --------------------------------------------------------- Configuration */

	/**
	 * Endpoint origin and secret. A constant in wp-config.php beats the
	 * option, so a staging copy of the database cannot post to production.
	 *
	 * With no URL of its own, this follows NVM Headless Core's storefront
	 * origin: two settings naming the same storefront is two settings that can
	 * disagree, and the core's value is the one that already has to be correct
	 * because the checkout handoff validates against it.
	 *
	 * @return array{url:string, secret:string, url_from_constant:bool, url_from_core:bool, secret_from_constant:bool}
	 */
	public static function config(): array {
		$url_from_constant    = defined( 'EE_STOREFRONT_URL' );
		$secret_from_constant = defined( 'EE_STOREFRONT_WEBHOOK_SECRET' );

		$url    = $url_from_constant ? (string) constant( 'EE_STOREFRONT_URL' ) : (string) get_option( self::OPTION_URL, '' );
		$secret = $secret_from_constant ? (string) constant( 'EE_STOREFRONT_WEBHOOK_SECRET' ) : (string) get_option( self::OPTION_SECRET, '' );

		$from_core = false;
		if ( '' === trim( $url ) ) {
			$url       = self::core_frontend_url();
			$from_core = '' !== $url;
		}

		return array(
			'url'                  => self::origin( $url ),
			'secret'               => trim( $secret ),
			'url_from_constant'    => $url_from_constant,
			'url_from_core'        => $from_core,
			'secret_from_constant' => $secret_from_constant,
		);
	}

	/**
	 * Whether a delivery could be sent at all: a URL and a secret. Until both
	 * are set nothing is queued. `EE_STOREFRONT_WEBHOOK_SECRET` defined as ''
	 * withholds every webhook even with a secret stored in the options.
	 */
	public static function ready(): bool {
		$config = self::config();
		return '' !== $config['url'] && '' !== $config['secret'];
	}

	/** The storefront origin NVM Headless Core is configured with, or ''. */
	public static function core_frontend_url(): string {
		if ( class_exists( 'NVM_Headless_Bridge' ) && method_exists( 'NVM_Headless_Bridge', 'frontend_url' ) ) {
			$url = (string) NVM_Headless_Bridge::frontend_url();
			if ( '' !== trim( $url ) ) {
				return $url;
			}
		}

		return (string) get_option( 'nvm_bridge_frontend_url', '' );
	}

	/** scheme://host[:port] or '', so a pasted page URL still posts to the right route. */
	public static function origin( string $url ): string {
		$url = trim( $url );
		if ( '' === $url ) {
			return '';
		}
		$parts = wp_parse_url( $url );
		if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) || ! in_array( $parts['scheme'], array( 'http', 'https' ), true ) ) {
			return '';
		}
		return $parts['scheme'] . '://' . $parts['host'] . ( isset( $parts['port'] ) ? ':' . (int) $parts['port'] : '' );
	}

	/** Every product the storefront lists, as ids. */
	public static function catalogue_ids(): array {
		if ( ! function_exists( 'wc_get_products' ) ) {
			return array();
		}
		$ids = wc_get_products(
			array(
				'status' => 'publish',
				'type'   => array( 'simple', 'variable' ),
				'limit'  => -1,
				'return' => 'ids',
			)
		);
		return array_map( 'intval', is_array( $ids ) ? $ids : array() );
	}

	/* ------------------------------------------------------------------ Admin */

	public static function admin_menu(): void {
		add_submenu_page(
			'woocommerce',
			__( 'Storefront sync', 'elite-edge-commerce' ),
			__( 'Storefront sync', 'elite-edge-commerce' ),
			'manage_woocommerce',
			self::ADMIN_PAGE,
			array( self::class, 'render_admin' )
		);
	}

	private static function guard( string $action ): void {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			wp_die( esc_html__( 'You cannot change the storefront sync settings.', 'elite-edge-commerce' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( $action );
	}

	private static function back( string $notice ): void {
		wp_safe_redirect( add_query_arg( 'ee', $notice, admin_url( 'admin.php?page=' . self::ADMIN_PAGE ) ) );
		exit;
	}

	public static function handle_save(): void {
		self::guard( self::ACTION_SAVE );

		if ( ! defined( 'EE_STOREFRONT_URL' ) ) {
			$raw = trim( (string) wp_unslash( $_POST['url'] ?? '' ) );
			if ( '' !== $raw && '' === self::origin( $raw ) ) {
				self::back( 'bad_url' );
			}
			update_option( self::OPTION_URL, self::origin( $raw ), false );
		}

		if ( ! defined( 'EE_STOREFRONT_WEBHOOK_SECRET' ) ) {
			if ( ! empty( $_POST['clear_secret'] ) ) {
				delete_option( self::OPTION_SECRET );
			} else {
				// Blank keeps the stored value: the field never echoes it back.
				$secret = trim( (string) wp_unslash( $_POST['secret'] ?? '' ) );
				if ( '' !== $secret ) {
					update_option( self::OPTION_SECRET, $secret, false );
				}
			}
		}

		self::back( 'saved' );
	}

	/** One synchronous delivery for the first catalogue product, so the outcome is on screen at once. */
	public static function handle_test(): void {
		self::guard( self::ACTION_TEST );

		$ids = self::catalogue_ids();
		if ( ! $ids ) {
			self::back( 'no_products' );
		}
		$product = wc_get_product( $ids[0] );
		if ( ! $product instanceof WC_Product ) {
			self::back( 'no_products' );
		}

		$result = self::send( EE_Product_Contract::key_for( $product ), $product->get_id(), 'save' );
		self::record( $result );

		if ( ! empty( $result['skipped'] ) ) {
			self::back( 'unconfigured' );
		}
		self::back( $result['ok'] ? 'test_ok' : 'test_failed' );
	}

	/**
	 * Refresh every product: one `ee.catalog` delivery, queued now, bypassing
	 * the window. It expires the catalogue and the Rank Math heads together,
	 * which is what one delivery per product used to do at the cost of a full
	 * catalogue read per product.
	 */
	public static function handle_all(): void {
		self::guard( self::ACTION_ALL );

		if ( ! self::ready() ) {
			self::back( 'unconfigured' );
		}
		self::enqueue_topic( 'ee.catalog', 'refresh', 0 );

		self::back( 'refresh_queued' );
	}

	public static function render_admin(): void {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			return;
		}

		$config = self::config();
		$last   = get_option( self::OPTION_LAST, array() );
		$last   = is_array( $last ) ? $last : array();
		$notice = isset( $_GET['ee'] ) ? sanitize_key( wp_unslash( $_GET['ee'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$ready  = '' !== $config['url'] && '' !== $config['secret'];
		$post   = esc_url( admin_url( 'admin-post.php' ) );

		echo '<div class="wrap"><h1>' . esc_html__( 'Storefront sync', 'elite-edge-commerce' ) . '</h1>';

		$messages = array(
			'saved'        => array( 'success', __( 'Saved.', 'elite-edge-commerce' ) ),
			'bad_url'      => array( 'error', __( 'The storefront URL must be a complete http or https origin.', 'elite-edge-commerce' ) ),
			'test_ok'      => array( 'success', __( 'The storefront accepted the webhook.', 'elite-edge-commerce' ) ),
			'test_failed'  => array( 'error', __( 'The webhook did not get through. The last result below says why.', 'elite-edge-commerce' ) ),
			'unconfigured' => array( 'warning', __( 'Set the storefront URL and the secret first.', 'elite-edge-commerce' ) ),
			'no_products'  => array( 'warning', __( 'There are no published products to send.', 'elite-edge-commerce' ) ),
			'refresh_queued' => array( 'success', __( 'Queued one catalogue refresh. It runs in the background; the last result updates when it completes.', 'elite-edge-commerce' ) ),
		);
		if ( isset( $messages[ $notice ] ) ) {
			echo '<div class="notice notice-' . esc_attr( $messages[ $notice ][0] ) . ' is-dismissible"><p>' . esc_html( $messages[ $notice ][1] ) . '</p></div>';
		}

		echo '<p style="max-width:70ch">' . esc_html__( 'When a product, its stock or its price changes, WordPress tells the storefront and the change is live within seconds.', 'elite-edge-commerce' ) . '</p>';
		$catalogue = EE_Commerce::MODE_CATALOGUE === EE_Commerce::mode();
		echo '<p style="max-width:70ch"><strong>' . ( $catalogue ? esc_html__( 'Mode: catalogue only.', 'elite-edge-commerce' ) : esc_html__( 'Mode: full.', 'elite-edge-commerce' ) ) . '</strong> '
			. ( $catalogue
				? esc_html__( 'The product contract and these webhooks only; pack offers, the storage-box gift and the Sale Challenge are not loaded.', 'elite-edge-commerce' )
				: esc_html__( 'Pack offers, the storage-box gift and the Sale Challenge are loaded.', 'elite-edge-commerce' ) )
			. ' ' . ( EE_Commerce::mode_from_constant() ? esc_html__( 'Set by EE_COMMERCE_MODE in wp-config.php.', 'elite-edge-commerce' ) : esc_html__( 'From the ee_commerce_mode option; full when it is not set.', 'elite-edge-commerce' ) ) . '</p>';
		echo '<p style="padding:12px 16px;border-left:4px solid ' . ( $ready ? '#2f8659' : '#b4423a' ) . ';background:#fff;max-width:70ch"><strong>' . ( $ready ? esc_html__( 'Sync is on.', 'elite-edge-commerce' ) : esc_html__( 'Sync is off.', 'elite-edge-commerce' ) ) . '</strong><br>';
		echo $ready
			? esc_html__( 'Product changes are sent to', 'elite-edge-commerce' ) . ' <code>' . esc_html( $config['url'] . self::PATH ) . '</code>'
			: esc_html__( 'Nothing is sent until both the storefront URL and the secret are set.', 'elite-edge-commerce' );
		echo '</p>';

		echo '<form method="post" action="' . $post . '"><input type="hidden" name="action" value="' . esc_attr( self::ACTION_SAVE ) . '">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		wp_nonce_field( self::ACTION_SAVE );
		echo '<table class="form-table" role="presentation"><tr><th scope="row"><label for="ee-storefront-url">' . esc_html__( 'Storefront URL', 'elite-edge-commerce' ) . '</label></th><td>';
		echo '<input type="url" id="ee-storefront-url" name="url" class="regular-text code" value="' . esc_attr( $config['url'] ) . '" placeholder="https://"' . disabled( $config['url_from_constant'], true, false ) . '>';
		$hint = $config['url_from_constant']
			? esc_html__( 'Set by EE_STOREFRONT_URL in wp-config.php.', 'elite-edge-commerce' )
			: ( $config['url_from_core']
				? sprintf(
					/* translators: %s: the storefront origin inherited from NVM Headless Core. */
					esc_html__( 'Leave empty to follow NVM Headless Core, which is currently %s.', 'elite-edge-commerce' ),
					'<code>' . esc_html( $config['url'] ) . '</code>'
				)
				: esc_html__( 'Leave empty to follow the storefront origin set in WooCommerce -> Headless Core.', 'elite-edge-commerce' ) );
		echo '<p class="description">' . wp_kses( $hint, array( 'code' => array() ) ) . '</p></td></tr>';
		echo '<tr><th scope="row"><label for="ee-storefront-secret">' . esc_html__( 'Webhook secret', 'elite-edge-commerce' ) . '</label></th><td>';
		echo '<input type="password" id="ee-storefront-secret" name="secret" class="regular-text code" value="" autocomplete="new-password" placeholder="' . ( '' !== $config['secret'] ? esc_attr__( '(set - leave blank to keep)', 'elite-edge-commerce' ) : '' ) . '"' . disabled( $config['secret_from_constant'], true, false ) . '>';
		echo '<p class="description">' . ( $config['secret_from_constant'] ? esc_html__( 'Set by EE_STOREFRONT_WEBHOOK_SECRET in wp-config.php.', 'elite-edge-commerce' ) : esc_html__( 'The same value as WOOCOMMERCE_WEBHOOK_SECRET on the storefront. It is never shown again.', 'elite-edge-commerce' ) ) . '</p>';
		if ( ! $config['secret_from_constant'] && '' !== $config['secret'] ) {
			echo '<label><input type="checkbox" name="clear_secret" value="1"> ' . esc_html__( 'Clear the stored secret', 'elite-edge-commerce' ) . '</label>';
		}
		echo '</td></tr></table>';
		submit_button( __( 'Save', 'elite-edge-commerce' ) );
		echo '</form>';

		echo '<form method="post" action="' . $post . '" style="display:inline-block;margin-right:12px"><input type="hidden" name="action" value="' . esc_attr( self::ACTION_TEST ) . '">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		wp_nonce_field( self::ACTION_TEST );
		submit_button( __( 'Send a test webhook', 'elite-edge-commerce' ), 'secondary', 'submit', false, $ready ? array() : array( 'disabled' => 'disabled' ) );
		echo '</form>';
		echo '<form method="post" action="' . $post . '" style="display:inline-block"><input type="hidden" name="action" value="' . esc_attr( self::ACTION_ALL ) . '">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		wp_nonce_field( self::ACTION_ALL );
		submit_button( __( 'Refresh every product', 'elite-edge-commerce' ), 'secondary', 'submit', false, $ready ? array() : array( 'disabled' => 'disabled' ) );
		echo '</form>';
		echo '<p class="description">' . esc_html__( 'The test sends one product now and reports the answer. Refresh queues one refresh of the whole catalogue; use it after an import.', 'elite-edge-commerce' ) . '</p>';

		echo '<h2>' . esc_html__( 'Last result', 'elite-edge-commerce' ) . '</h2>';
		if ( ! $last ) {
			echo '<p>' . esc_html__( 'Nothing has been sent yet.', 'elite-edge-commerce' ) . '</p></div>';
			return;
		}
		echo '<table class="widefat striped" style="max-width:70ch"><tbody>';
		echo '<tr><th>' . esc_html__( 'When', 'elite-edge-commerce' ) . '</th><td>' . esc_html( (string) ( $last['at'] ?? '' ) ) . ' (UTC)</td></tr>';
		echo '<tr><th>' . esc_html__( 'Product key or topic', 'elite-edge-commerce' ) . '</th><td><code>' . esc_html( (string) ( $last['key'] ?? '' ) ) . '</code></td></tr>';
		echo '<tr><th>' . esc_html__( 'Reason', 'elite-edge-commerce' ) . '</th><td><code>' . esc_html( (string) ( $last['reason'] ?? '' ) ) . '</code></td></tr>';
		echo '<tr><th>' . esc_html__( 'Outcome', 'elite-edge-commerce' ) . '</th><td>';
		if ( ! empty( $last['ok'] ) ) {
			echo '<strong style="color:#2f8659">' . esc_html__( 'Accepted', 'elite-edge-commerce' ) . '</strong> (HTTP ' . (int) ( $last['status'] ?? 0 ) . ')';
		} elseif ( ! empty( $last['skipped'] ) ) {
			echo '<strong style="color:#b4423a">' . esc_html__( 'Skipped', 'elite-edge-commerce' ) . '</strong> <code>' . esc_html( (string) $last['skipped'] ) . '</code>';
		} else {
			echo '<strong style="color:#b4423a">' . esc_html__( 'Failed', 'elite-edge-commerce' ) . '</strong>' . ( ! empty( $last['status'] ) ? ' (HTTP ' . (int) $last['status'] . ')' : '' ) . '<br>' . esc_html( (string) ( $last['error'] ?? '' ) );
		}
		echo '</td></tr></tbody></table></div>';
	}
}

/* ---------------------------------------------------------------- WP-CLI */

if ( defined( 'WP_CLI' ) && WP_CLI && class_exists( 'WP_CLI' ) ) {
	/**
	 * Tell the storefront the catalogue changed.
	 */
	final class EE_Commerce_CLI {

		/**
		 * Send the signed webhook now: ee.product for one product, or one ee.catalog refresh of the whole catalogue.
		 *
		 * ## OPTIONS
		 *
		 * [--key=<key>]
		 * : Storefront key or WordPress slug of one product. Omit to refresh the whole catalogue in one delivery.
		 *
		 * [--reason=<reason>]
		 * : One of stock, price, save. Defaults to save.
		 *
		 * ## EXAMPLES
		 *
		 *     wp ee-commerce refresh
		 *     wp ee-commerce refresh --key=sample-product
		 */
		public function refresh( $args, $assoc_args ): void {
			$reason = (string) ( $assoc_args['reason'] ?? 'save' );
			if ( ! in_array( $reason, EE_Storefront_Revalidation::REASONS, true ) ) {
				WP_CLI::error( 'reason must be one of ' . implode( ', ', EE_Storefront_Revalidation::REASONS ) . '.' );
			}

			$config = EE_Storefront_Revalidation::config();
			if ( '' === $config['url'] ) {
				WP_CLI::error( 'No storefront origin. Set one in WooCommerce -> Headless Core, or in this plugin\x27s settings. Nothing sent.' );
			}
			if ( '' === $config['secret'] ) {
				WP_CLI::error( 'ee_storefront_webhook_secret is empty. Nothing sent.' );
			}

			$key = isset( $assoc_args['key'] ) ? (string) $assoc_args['key'] : '';
			if ( '' === $key ) {
				// The whole catalogue: one delivery, which the storefront answers
				// with one catalogue read rather than one per product.
				$result = EE_Storefront_Revalidation::send_topic( 'ee.catalog', 'refresh' );
				if ( ! $result['ok'] ) {
					WP_CLI::error( 'ee.catalog: ' . ( '' !== $result['error'] ? $result['error'] : 'HTTP ' . $result['status'] ) );
				}
				WP_CLI::success( sprintf( 'Catalogue refresh sent to %s%s (HTTP %d).', $config['url'], EE_Storefront_Revalidation::PATH, $result['status'] ) );
				return;
			}
			$id = EE_Product_Contract::product_id_for_key( $key );
			if ( $id < 1 ) {
				WP_CLI::error( 'No product answers to key ' . $key . '.' );
			}
			$ids = array( $id );

			$sent   = 0;
			$failed = 0;
			foreach ( $ids as $id ) {
				$product = wc_get_product( $id );
				if ( ! $product instanceof WC_Product ) {
					continue;
				}
				$product_key = EE_Product_Contract::key_for( $product );
				$result      = EE_Storefront_Revalidation::send( $product_key, $id, $reason );
				if ( $result['ok'] ) {
					++$sent;
					WP_CLI::log( sprintf( 'ok    %-32s #%d HTTP %d', $product_key, $id, $result['status'] ) );
				} else {
					++$failed;
					WP_CLI::warning( sprintf( '%-32s #%d %s', $product_key, $id, '' !== $result['error'] ? $result['error'] : 'HTTP ' . $result['status'] ) );
				}
			}

			if ( $failed > 0 ) {
				WP_CLI::error( sprintf( '%d sent, %d failed.', $sent, $failed ) );
			}
			WP_CLI::success( sprintf( '%d sent to %s%s.', $sent, $config['url'], EE_Storefront_Revalidation::PATH ) );
		}
	}

	WP_CLI::add_command( 'ee-commerce', 'EE_Commerce_CLI' );
}
