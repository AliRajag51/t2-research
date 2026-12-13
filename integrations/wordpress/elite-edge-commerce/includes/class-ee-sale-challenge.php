<?php
/**
 * Elite Edge Biotech Sale Challenge: the team's leaderboard.
 *
 * During a sale window, customers referred by an affiliate (link or coupon,
 * as AffiliateWP credits them) who reach a qualifying total compete for the
 * top three places, and each affiliate earns a bonus tier from how many of
 * their customers reach it. The affiliate with the highest referred sales is
 * the top affiliate.
 *
 * Read-only. Every number comes from AffiliateWP's accepted referrals
 * (`unpaid` or `paid`, so pending, rejected and refunded ones never count)
 * and from the WooCommerce orders they reference; nothing here creates a
 * referral, pays a bonus or issues store credit. Those stay with the team.
 *
 * Admin only (WooCommerce -> Sale Challenge), computed on request and held
 * for ten minutes, so the leaderboard costs the shop nothing while nobody is
 * looking at it. Money is integer cents throughout.
 */

defined( 'ABSPATH' ) || exit;

final class EE_Sale_Challenge {

	const OPTION = 'ee_sale_challenge';
	const SLUG   = 'ee-sale-challenge';
	const CAP    = 'manage_woocommerce';
	const TTL    = 600;

	/** Customers reaching the threshold => the affiliate's bonus, in cents. Highest first. */
	const BONUS_TIERS = array(
		20 => 50000,
		10 => 20000,
		5  => 10000,
	);

	public static function boot(): void {
		if ( ! is_admin() ) {
			return;
		}
		add_action( 'admin_menu', array( self::class, 'menu' ), 60 );
		add_action( 'admin_post_ee_sale_challenge_save', array( self::class, 'save' ) );
		add_action( 'admin_post_ee_sale_challenge_csv', array( self::class, 'csv' ) );
	}

	/* ------------------------------------------------------------- settings */

	/**
	 * Start and end as `Y-m-d\TH:i` in the site's time zone ('' until set),
	 * the qualifying threshold in whole dollars, and what counts toward it:
	 * `items` (products after discounts, before shipping and tax) or `total`
	 * (everything the customer paid). Refunds are taken off either way.
	 */
	public static function settings(): array {
		$saved = get_option( self::OPTION, array() );
		$saved = is_array( $saved ) ? $saved : array();
		return array(
			'start'     => isset( $saved['start'] ) ? (string) $saved['start'] : '',
			'end'       => isset( $saved['end'] ) ? (string) $saved['end'] : '',
			'threshold' => isset( $saved['threshold'] ) ? max( 1, (int) $saved['threshold'] ) : 500,
			'basis'     => isset( $saved['basis'] ) && 'total' === $saved['basis'] ? 'total' : 'items',
		);
	}

	private static function local_time( string $value ): ?DateTimeImmutable {
		if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $value ) ) {
			return null;
		}
		$time = DateTimeImmutable::createFromFormat( 'Y-m-d\TH:i', $value, wp_timezone() );
		return $time ? $time : null;
	}

	/** The sale window as Unix timestamps, or null until both ends are set and in order. */
	public static function window( array $settings ): ?array {
		$start = self::local_time( $settings['start'] );
		$end   = self::local_time( $settings['end'] );
		if ( ! $start || ! $end || $end <= $start ) {
			return null;
		}
		return array( $start->getTimestamp(), $end->getTimestamp() );
	}

	public static function save(): void {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'You are not allowed to change the Sale Challenge.', 'elite-edge-commerce' ), 403 );
		}
		check_admin_referer( 'ee_sale_challenge_save' );
		$posted = array(
			'start'     => isset( $_POST['start'] ) ? sanitize_text_field( wp_unslash( $_POST['start'] ) ) : '',
			'end'       => isset( $_POST['end'] ) ? sanitize_text_field( wp_unslash( $_POST['end'] ) ) : '',
			'threshold' => isset( $_POST['threshold'] ) ? absint( wp_unslash( $_POST['threshold'] ) ) : 500,
			'basis'     => isset( $_POST['basis'] ) && 'total' === $_POST['basis'] ? 'total' : 'items',
		);
		foreach ( array( 'start', 'end' ) as $key ) {
			if ( '' !== $posted[ $key ] && ! self::local_time( $posted[ $key ] ) ) {
				$posted[ $key ] = '';
			}
		}
		$posted['threshold'] = max( 1, $posted['threshold'] );
		update_option( self::OPTION, $posted, false );
		wp_safe_redirect( add_query_arg( array( 'page' => self::SLUG, 'saved' => '1' ), admin_url( 'admin.php' ) ) );
		exit;
	}

	/* ------------------------------------------------------------- standings */

	/**
	 * The leaderboard from plain rows, one per referred order:
	 * `affiliate_id`, `affiliate` (name), `customer` (stable key), `label`,
	 * `email`, `amount` (qualifying cents) and `order` (id).
	 *
	 * A customer's total is every referred order of theirs in the window,
	 * whichever affiliate it was credited to; an affiliate's count is the
	 * customers whose orders credited to *that* affiliate reach the
	 * threshold. Pure, so it can be tested without WordPress.
	 */
	public static function standings( array $rows, int $threshold_cents ): array {
		$customers  = array();
		$affiliates = array();
		$pairs      = array();
		$seen       = array();

		foreach ( $rows as $row ) {
			$order = (int) $row['order'];
			if ( isset( $seen[ $order ] ) ) {
				continue; // One order is one sale, whatever AffiliateWP holds for it.
			}
			$seen[ $order ] = true;
			$amount         = max( 0, (int) $row['amount'] );
			$customer       = (string) $row['customer'];
			$affiliate      = (int) $row['affiliate_id'];

			if ( ! isset( $customers[ $customer ] ) ) {
				$customers[ $customer ] = array(
					'customer'   => $customer,
					'label'      => (string) $row['label'],
					'email'      => (string) $row['email'],
					'total'      => 0,
					'orders'     => 0,
					'affiliates' => array(),
				);
			}
			$customers[ $customer ]['total']  += $amount;
			$customers[ $customer ]['orders'] += 1;
			$customers[ $customer ]['affiliates'][ $affiliate ] = (string) $row['affiliate'];

			if ( ! isset( $affiliates[ $affiliate ] ) ) {
				$affiliates[ $affiliate ] = array(
					'affiliate_id' => $affiliate,
					'name'         => (string) $row['affiliate'],
					'sales'        => 0,
					'orders'       => 0,
					'qualifying'   => 0,
					'bonus'        => 0,
				);
			}
			$affiliates[ $affiliate ]['sales']  += $amount;
			$affiliates[ $affiliate ]['orders'] += 1;

			$pair           = $affiliate . '|' . $customer;
			$pairs[ $pair ] = ( $pairs[ $pair ] ?? 0 ) + $amount;
		}

		foreach ( $pairs as $pair => $total ) {
			if ( $total >= $threshold_cents ) {
				$affiliate = (int) strtok( $pair, '|' );
				$affiliates[ $affiliate ]['qualifying'] += 1;
			}
		}
		foreach ( $affiliates as $id => $affiliate ) {
			foreach ( self::BONUS_TIERS as $needed => $bonus ) {
				if ( $affiliate['qualifying'] >= $needed ) {
					$affiliates[ $id ]['bonus'] = $bonus;
					break;
				}
			}
		}

		$qualified = array_values(
			array_filter(
				$customers,
				static function ( $customer ) use ( $threshold_cents ) {
					return $customer['total'] >= $threshold_cents;
				}
			)
		);
		usort(
			$qualified,
			static function ( $a, $b ) {
				return $b['total'] <=> $a['total'] ?: $b['orders'] <=> $a['orders'] ?: strcmp( $a['customer'], $b['customer'] );
			}
		);
		$affiliates = array_values( $affiliates );
		usort(
			$affiliates,
			static function ( $a, $b ) {
				return $b['sales'] <=> $a['sales'] ?: $b['qualifying'] <=> $a['qualifying'] ?: $a['affiliate_id'] <=> $b['affiliate_id'];
			}
		);

		return array(
			'customers'  => $qualified,
			'top3'       => array_slice( $qualified, 0, 3 ),
			'affiliates' => $affiliates,
			'orders'     => count( $seen ),
		);
	}

	/* ------------------------------------------------------------ the data */

	private static function cents( $amount ): int {
		return (int) round( (float) $amount * 100 );
	}

	/** What an order counts toward the threshold, in cents, after refunds. */
	public static function qualifying_cents( $order, string $basis ): int {
		if ( 'total' === $basis ) {
			return max( 0, self::cents( $order->get_total() ) - self::cents( $order->get_total_refunded() ) );
		}
		$cents = 0;
		foreach ( $order->get_items( 'line_item' ) as $item_id => $item ) {
			// The line total is WooCommerce's post-coupon, tax-exclusive amount.
			$cents += self::cents( $item->get_total() ) - self::cents( $order->get_total_refunded_for_item( $item_id ) );
		}
		return max( 0, $cents );
	}

	private static function customer_label( $order ): string {
		$first = trim( (string) $order->get_billing_first_name() );
		$last  = trim( (string) $order->get_billing_last_name() );
		$label = trim( $first . ' ' . ( '' !== $last ? mb_substr( $last, 0, 1 ) . '.' : '' ) );
		return '' !== $label ? $label : __( 'Customer', 'elite-edge-commerce' );
	}

	/** One row per accepted WooCommerce referral whose order falls in the window. */
	public static function rows( array $settings ): array {
		$window = self::window( $settings );
		if ( ! $window || ! function_exists( 'affiliate_wp' ) || ! function_exists( 'wc_get_order' ) ) {
			return array();
		}
		list( $start, $end ) = $window;

		/* AffiliateWP is asked for a day either side, so its own date storage
		   cannot clip the window; the order's creation time decides. */
		$referrals = affiliate_wp()->referrals->get_referrals(
			array(
				'number'  => -1,
				'context' => 'woocommerce',
				'status'  => array( 'unpaid', 'paid' ),
				'date'    => array(
					'start' => gmdate( 'Y-m-d H:i:s', $start - DAY_IN_SECONDS ),
					'end'   => gmdate( 'Y-m-d H:i:s', $end + DAY_IN_SECONDS ),
				),
			)
		);

		$paid = wc_get_is_paid_statuses();
		$rows = array();
		foreach ( (array) $referrals as $referral ) {
			$order = wc_get_order( (int) $referral->reference );
			if ( ! $order || 'shop_order' !== $order->get_type() || 'USD' !== $order->get_currency()
				|| ! in_array( $order->get_status(), $paid, true ) ) {
				continue;
			}
			$created = $order->get_date_created();
			$time    = $created ? $created->getTimestamp() : 0;
			if ( $time < $start || $time >= $end ) {
				continue;
			}
			$user_id   = (int) $order->get_customer_id();
			$email     = strtolower( trim( (string) $order->get_billing_email() ) );
			$affiliate = (int) $referral->affiliate_id;
			$name      = function_exists( 'affwp_get_affiliate_name' ) ? (string) affwp_get_affiliate_name( $affiliate ) : '';
			if ( '' === trim( $name ) && function_exists( 'affwp_get_affiliate_username' ) ) {
				$name = (string) affwp_get_affiliate_username( $affiliate );
			}
			$rows[] = array(
				'affiliate_id' => $affiliate,
				'affiliate'    => '' !== trim( $name ) ? $name : '#' . $affiliate,
				'customer'     => $user_id > 0 ? 'user:' . $user_id : 'email:' . $email,
				'label'        => self::customer_label( $order ),
				'email'        => $email,
				'amount'       => self::qualifying_cents( $order, $settings['basis'] ),
				'order'        => (int) $order->get_id(),
			);
		}
		return $rows;
	}

	/** The standings for the saved settings, held ten minutes unless refreshed. */
	public static function current( bool $refresh = false ): array {
		$settings = self::settings();
		$key      = 'ee_sale_challenge_' . md5( wp_json_encode( $settings ) );
		$cached   = $refresh ? false : get_transient( $key );
		if ( is_array( $cached ) ) {
			return $cached;
		}
		$standings                = self::standings( self::rows( $settings ), $settings['threshold'] * 100 );
		$standings['computed_at'] = time();
		set_transient( $key, $standings, self::TTL );
		return $standings;
	}

	/* ----------------------------------------------------------- admin page */

	public static function menu(): void {
		add_submenu_page(
			'woocommerce',
			__( 'Sale Challenge', 'elite-edge-commerce' ),
			__( 'Sale Challenge', 'elite-edge-commerce' ),
			self::CAP,
			self::SLUG,
			array( self::class, 'render' )
		);
	}

	private static function money( int $cents ): string {
		return '$' . number_format( $cents / 100, 2 );
	}

	public static function render(): void {
		if ( ! current_user_can( self::CAP ) ) {
			return;
		}
		$settings  = self::settings();
		$window    = self::window( $settings );
		$ready     = function_exists( 'affiliate_wp' );
		$refresh   = isset( $_GET['refresh'] ) && check_admin_referer( 'ee_sale_challenge_refresh' );
		$standings = $window && $ready ? self::current( (bool) $refresh ) : null;
		$csv_url   = wp_nonce_url( admin_url( 'admin-post.php?action=ee_sale_challenge_csv' ), 'ee_sale_challenge_csv' );
		$fresh_url = wp_nonce_url( add_query_arg( array( 'page' => self::SLUG, 'refresh' => '1' ), admin_url( 'admin.php' ) ), 'ee_sale_challenge_refresh' );
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Sale Challenge', 'elite-edge-commerce' ); ?></h1>
			<p><?php esc_html_e( 'Customers referred by an affiliate (link or coupon) during the sale, ranked by their qualifying purchases. Only referrals AffiliateWP has accepted count; pending, rejected and refunded orders do not.', 'elite-edge-commerce' ); ?></p>
			<?php if ( isset( $_GET['saved'] ) ) : ?>
				<div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'Settings saved.', 'elite-edge-commerce' ); ?></p></div>
			<?php endif; ?>
			<?php if ( ! $ready ) : ?>
				<div class="notice notice-error"><p><?php esc_html_e( 'AffiliateWP is not active, so there is nothing to rank.', 'elite-edge-commerce' ); ?></p></div>
			<?php endif; ?>

			<h2><?php esc_html_e( 'Settings', 'elite-edge-commerce' ); ?></h2>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="ee_sale_challenge_save" />
				<?php wp_nonce_field( 'ee_sale_challenge_save' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="ee-sc-start"><?php esc_html_e( 'Sale starts', 'elite-edge-commerce' ); ?></label></th>
						<td><input type="datetime-local" id="ee-sc-start" name="start" value="<?php echo esc_attr( $settings['start'] ); ?>" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="ee-sc-end"><?php esc_html_e( 'Sale ends', 'elite-edge-commerce' ); ?></label></th>
						<td>
							<input type="datetime-local" id="ee-sc-end" name="end" value="<?php echo esc_attr( $settings['end'] ); ?>" />
							<p class="description">
								<?php
								/* translators: %s: the site's time zone, e.g. America/Los_Angeles. */
								echo esc_html( sprintf( __( 'Both in the site time zone (%s). Orders placed from the start up to, not including, the end count.', 'elite-edge-commerce' ), wp_timezone_string() ) );
								?>
							</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="ee-sc-threshold"><?php esc_html_e( 'Qualifying total (USD)', 'elite-edge-commerce' ); ?></label></th>
						<td><input type="number" min="1" step="1" id="ee-sc-threshold" name="threshold" value="<?php echo esc_attr( (string) $settings['threshold'] ); ?>" class="small-text" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="ee-sc-basis"><?php esc_html_e( 'What counts', 'elite-edge-commerce' ); ?></label></th>
						<td>
							<select id="ee-sc-basis" name="basis">
								<option value="items" <?php selected( $settings['basis'], 'items' ); ?>><?php esc_html_e( 'Products after discounts (no shipping or tax)', 'elite-edge-commerce' ); ?></option>
								<option value="total" <?php selected( $settings['basis'], 'total' ); ?>><?php esc_html_e( 'Full amount paid (with shipping and tax)', 'elite-edge-commerce' ); ?></option>
							</select>
							<p class="description"><?php esc_html_e( 'Refunds are taken off either way.', 'elite-edge-commerce' ); ?></p>
						</td>
					</tr>
				</table>
				<?php submit_button( __( 'Save settings', 'elite-edge-commerce' ) ); ?>
			</form>

			<?php if ( ! $window ) : ?>
				<p><strong><?php esc_html_e( 'Set the start and end of the sale to see the leaderboard.', 'elite-edge-commerce' ); ?></strong></p>
			<?php elseif ( $standings ) : ?>
				<p>
					<?php
					/* translators: 1: number of orders, 2: time the figures were computed. */
					echo esc_html( sprintf( __( '%1$d referred orders in the window. Figures from %2$s.', 'elite-edge-commerce' ), $standings['orders'], wp_date( 'Y-m-d H:i', $standings['computed_at'] ) ) );
					?>
					<a href="<?php echo esc_url( $fresh_url ); ?>"><?php esc_html_e( 'Refresh now', 'elite-edge-commerce' ); ?></a>
					&middot;
					<a href="<?php echo esc_url( $csv_url ); ?>"><?php esc_html_e( 'Download CSV', 'elite-edge-commerce' ); ?></a>
				</p>

				<h2><?php esc_html_e( 'Top customers', 'elite-edge-commerce' ); ?></h2>
				<?php self::customer_table( $standings['customers'] ); ?>

				<h2><?php esc_html_e( 'Affiliates', 'elite-edge-commerce' ); ?></h2>
				<?php self::affiliate_table( $standings['affiliates'] ); ?>
			<?php endif; ?>
		</div>
		<?php
	}

	private static function customer_table( array $customers ): void {
		if ( ! $customers ) {
			echo '<p>' . esc_html__( 'No customer has reached the qualifying total yet.', 'elite-edge-commerce' ) . '</p>';
			return;
		}
		echo '<table class="widefat striped"><thead><tr>';
		foreach ( array( __( 'Rank', 'elite-edge-commerce' ), __( 'Customer', 'elite-edge-commerce' ), __( 'Email', 'elite-edge-commerce' ), __( 'Affiliate', 'elite-edge-commerce' ), __( 'Orders', 'elite-edge-commerce' ), __( 'Qualifying total', 'elite-edge-commerce' ) ) as $heading ) {
			echo '<th scope="col">' . esc_html( $heading ) . '</th>';
		}
		echo '</tr></thead><tbody>';
		foreach ( $customers as $index => $customer ) {
			$prize = $index < 3 ? array( '1st', '2nd', '3rd' )[ $index ] . ' &middot; ' : '';
			echo '<tr><td>' . $prize . esc_html( (string) ( $index + 1 ) ) . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- fixed markup.
			echo '<td>' . esc_html( $customer['label'] ) . '</td>';
			echo '<td>' . esc_html( $customer['email'] ) . '</td>';
			echo '<td>' . esc_html( implode( ', ', $customer['affiliates'] ) ) . '</td>';
			echo '<td>' . esc_html( (string) $customer['orders'] ) . '</td>';
			echo '<td>' . esc_html( self::money( $customer['total'] ) ) . '</td></tr>';
		}
		echo '</tbody></table>';
	}

	private static function affiliate_table( array $affiliates ): void {
		if ( ! $affiliates ) {
			echo '<p>' . esc_html__( 'No referred orders in the sale window yet.', 'elite-edge-commerce' ) . '</p>';
			return;
		}
		echo '<table class="widefat striped"><thead><tr>';
		foreach ( array( __( 'Rank', 'elite-edge-commerce' ), __( 'Affiliate', 'elite-edge-commerce' ), __( 'Referred sales', 'elite-edge-commerce' ), __( 'Orders', 'elite-edge-commerce' ), __( 'Customers at the qualifying total', 'elite-edge-commerce' ), __( 'Bonus tier', 'elite-edge-commerce' ) ) as $heading ) {
			echo '<th scope="col">' . esc_html( $heading ) . '</th>';
		}
		echo '</tr></thead><tbody>';
		foreach ( $affiliates as $index => $affiliate ) {
			$rank = 0 === $index ? __( '1 · Top affiliate', 'elite-edge-commerce' ) : (string) ( $index + 1 );
			echo '<tr><td>' . esc_html( $rank ) . '</td>';
			echo '<td>' . esc_html( $affiliate['name'] ) . '</td>';
			echo '<td>' . esc_html( self::money( $affiliate['sales'] ) ) . '</td>';
			echo '<td>' . esc_html( (string) $affiliate['orders'] ) . '</td>';
			echo '<td>' . esc_html( (string) $affiliate['qualifying'] ) . '</td>';
			echo '<td>' . esc_html( $affiliate['bonus'] ? self::money( $affiliate['bonus'] ) : '—' ) . '</td></tr>';
		}
		echo '</tbody></table>';
	}

	/* ------------------------------------------------------------------ CSV */

	/** A spreadsheet cell that cannot be read back as a formula. */
	public static function cell( $value ): string {
		$value = (string) $value;
		return preg_match( '/^[=+\-@\t\r]/', $value ) ? "'" . $value : $value;
	}

	public static function csv(): void {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'You are not allowed to export the Sale Challenge.', 'elite-edge-commerce' ), 403 );
		}
		check_admin_referer( 'ee_sale_challenge_csv' );
		$standings = self::window( self::settings() ) ? self::current() : null;
		nocache_headers();
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename=sale-challenge-' . gmdate( 'Y-m-d-His' ) . '.csv' );
		$out = fopen( 'php://output', 'w' );
		fputcsv( $out, array( 'section', 'rank', 'name', 'email', 'affiliate', 'orders', 'total_usd', 'customers_at_threshold', 'bonus_usd' ) );
		if ( $standings ) {
			foreach ( $standings['customers'] as $index => $customer ) {
				fputcsv( $out, array_map( array( self::class, 'cell' ), array( 'customer', $index + 1, $customer['label'], $customer['email'], implode( ', ', $customer['affiliates'] ), $customer['orders'], number_format( $customer['total'] / 100, 2, '.', '' ), '', '' ) ) );
			}
			foreach ( $standings['affiliates'] as $index => $affiliate ) {
				fputcsv( $out, array_map( array( self::class, 'cell' ), array( 'affiliate', $index + 1, $affiliate['name'], '', '', $affiliate['orders'], number_format( $affiliate['sales'] / 100, 2, '.', '' ), $affiliate['qualifying'], number_format( $affiliate['bonus'] / 100, 2, '.', '' ) ) ) );
			}
		}
		fclose( $out ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fclose -- php://output stream.
		exit;
	}
}
