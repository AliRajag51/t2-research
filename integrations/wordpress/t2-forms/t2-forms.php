<?php
/**
 * Plugin Name:       T2 Forms
 * Description:       Sends the T2 Research Labs storefront's contact and newsletter forms by email through WordPress (wp_mail, so the site's SMTP plugin delivers them). Server-to-server only: requests must carry the NVM Headless Core bridge key.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Author:            T2 Research Labs
 * License:           GPL-2.0-or-later
 * Text Domain:       t2-forms
 *
 * Routes (POST, JSON, header x-nvm-bridge-key):
 *   /wp-json/t2/v1/contact     { name, email, subject, message }
 *   /wp-json/t2/v1/newsletter  { email }
 * Recipient: option t2_forms_recipient, else the site admin email.
 * Newsletter sign-ups are also kept in option t2_newsletter_subscribers
 * (email => date) so the list can be exported; nothing is sent to the
 * subscriber. No settings screen, no external requests.
 */

defined( 'ABSPATH' ) || exit;

final class T2_Forms {

	const NS          = 't2/v1';
	const SUBSCRIBERS = 't2_newsletter_subscribers';

	public static function boot(): void {
		add_action( 'rest_api_init', array( self::class, 'routes' ) );
	}

	public static function routes(): void {
		register_rest_route( self::NS, '/contact', array(
			'methods'             => 'POST',
			'callback'            => array( self::class, 'contact' ),
			'permission_callback' => array( self::class, 'trusted' ),
		) );
		register_rest_route( self::NS, '/newsletter', array(
			'methods'             => 'POST',
			'callback'            => array( self::class, 'newsletter' ),
			'permission_callback' => array( self::class, 'trusted' ),
		) );
	}

	/** Only the storefront's server holds the bridge key; browsers can never call these routes. */
	public static function trusted( WP_REST_Request $request ) {
		$secret   = class_exists( 'NVM_Headless_Bridge' ) && method_exists( 'NVM_Headless_Bridge', 'secret' ) ? (string) NVM_Headless_Bridge::secret() : '';
		$provided = (string) $request->get_header( 'x-nvm-bridge-key' );
		if ( '' === $secret || '' === $provided || ! hash_equals( $secret, $provided ) ) {
			return new WP_Error( 't2_forms_forbidden', 'Not allowed.', array( 'status' => 403 ) );
		}
		return true;
	}

	private static function recipient(): string {
		$to = (string) get_option( 't2_forms_recipient', '' );
		return is_email( $to ) ? $to : (string) get_option( 'admin_email' );
	}

	/** One line of plain text: no line breaks (blocks header injection), bounded length. */
	private static function line( $value, int $max ): string {
		$value = sanitize_text_field( (string) $value );
		return trim( mb_substr( str_replace( array( "\r", "\n" ), ' ', $value ), 0, $max ) );
	}

	private static function invalid( string $message ): WP_Error {
		return new WP_Error( 't2_forms_invalid', $message, array( 'status' => 400 ) );
	}

	private static function failed(): WP_Error {
		return new WP_Error( 't2_forms_mail_failed', 'Your message could not be sent right now. Please try again shortly.', array( 'status' => 502 ) );
	}

	public static function contact( WP_REST_Request $request ) {
		$name    = self::line( $request->get_param( 'name' ), 100 );
		$email   = sanitize_email( (string) $request->get_param( 'email' ) );
		$subject = self::line( $request->get_param( 'subject' ), 100 );
		$message = trim( mb_substr( sanitize_textarea_field( (string) $request->get_param( 'message' ) ), 0, 5000 ) );

		if ( '' === $name || ! is_email( $email ) || '' === $message ) {
			return self::invalid( 'Enter your name, a valid email and a message.' );
		}
		$subject = '' === $subject ? 'General Questions' : $subject;

		$body = "New message from the T2 Research Labs contact form.\n\n"
			. "Name: {$name}\n"
			. "Email: {$email}\n"
			. "Subject: {$subject}\n\n"
			. "Message:\n{$message}\n\n"
			. '— Sent ' . wp_date( 'Y-m-d H:i T' ) . '. Reply to this email to answer the customer.';

		$sent = wp_mail(
			self::recipient(),
			'[T2 Research Labs] Contact: ' . $subject,
			$body,
			array(
				'Content-Type: text/plain; charset=UTF-8',
				'Reply-To: ' . $name . ' <' . $email . '>',
			)
		);

		return $sent ? rest_ensure_response( array( 'ok' => true ) ) : self::failed();
	}

	public static function newsletter( WP_REST_Request $request ) {
		$email = strtolower( sanitize_email( (string) $request->get_param( 'email' ) ) );
		if ( ! is_email( $email ) ) {
			return self::invalid( 'Enter a valid email address.' );
		}

		$list = get_option( self::SUBSCRIBERS, array() );
		$list = is_array( $list ) ? $list : array();
		if ( isset( $list[ $email ] ) ) {
			// Already subscribed: same answer, no second notification.
			return rest_ensure_response( array( 'ok' => true ) );
		}

		$sent = wp_mail(
			self::recipient(),
			'[T2 Research Labs] New newsletter subscriber',
			"New newsletter sign-up from the T2 Research Labs website.\n\n"
				. "Email: {$email}\n"
				. "The subscriber agreed to receive email updates and offers.\n\n"
				. '— Sent ' . wp_date( 'Y-m-d H:i T' ) . '.',
			array( 'Content-Type: text/plain; charset=UTF-8' )
		);
		if ( ! $sent ) {
			return self::failed();
		}

		$list[ $email ] = gmdate( 'c' );
		update_option( self::SUBSCRIBERS, $list, false );
		return rest_ensure_response( array( 'ok' => true ) );
	}
}

T2_Forms::boot();
