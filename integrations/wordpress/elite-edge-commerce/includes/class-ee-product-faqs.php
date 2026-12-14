<?php
/**
 * The product FAQ editor: a "Storefront FAQs" box on the WooCommerce product
 * screen, where the team writes the questions and answers the storefront
 * prints under a product's reviews.
 *
 * Saved as `_ee_product_faqs` post meta, a list of question/answer pairs in
 * plain text; EE_Product_Contract publishes it as `extensions.ee.faqs`.
 * Saving the product sends the usual `ee.product` webhook, so the storefront
 * page refreshes. Admin only: nothing here runs on a storefront read. The
 * storefront screens every pair against its compliance rules and withholds
 * one that fails, so the box says what is not allowed.
 */

defined( 'ABSPATH' ) || exit;

final class EE_Product_Faqs {

	const NONCE           = 'ee_product_faqs_nonce';
	const FIELD           = 'ee_product_faqs';
	const MAX             = 12;
	/** Empty rows offered under the saved ones; save the product for more. */
	const BLANK_ROWS      = 3;
	const QUESTION_LENGTH = 200;
	const ANSWER_LENGTH   = 1500;

	public static function boot(): void {
		add_action( 'add_meta_boxes_product', array( self::class, 'add_box' ) );
		// Before WooCommerce's own product save (priority 10), so the save that
		// queues the `ee.product` webhook already sees the new list.
		add_action( 'woocommerce_process_product_meta', array( self::class, 'save' ), 5, 1 );
	}

	public static function add_box(): void {
		add_meta_box(
			'ee-product-faqs',
			__( 'Storefront FAQs', 'elite-edge-commerce' ),
			array( self::class, 'render' ),
			'product',
			'normal',
			'default'
		);
	}

	/** @param WP_Post $post */
	public static function render( $post ): void {
		$rows  = EE_Product_Contract::faqs_from_meta( get_post_meta( $post->ID, EE_Product_Contract::FAQ_META, true ) );
		$blank = max( 0, min( self::BLANK_ROWS, self::MAX - count( $rows ) ) );
		for ( $i = 0; $i < $blank; $i++ ) {
			$rows[] = array(
				'question' => '',
				'answer'   => '',
			);
		}

		wp_nonce_field( self::NONCE, self::NONCE );
		echo '<p class="description">' . esc_html__( 'Shown under the reviews on this product\'s storefront page, before the standard questions every product gets. Plain text; a blank line starts a new paragraph. Research use only: no dosing, administration, benefits, results or health claims, and no comparisons to prescription drugs. An answer that breaks these rules is not shown. Empty a question to remove it, and save the product for more empty rows.', 'elite-edge-commerce' ) . '</p>';

		foreach ( $rows as $index => $row ) {
			$name = self::FIELD . '[' . (int) $index . ']';
			printf(
				'<p><label for="%1$s-question"><strong>%2$s</strong></label><br /><input type="text" class="widefat" id="%1$s-question" name="%3$s[question]" value="%4$s" maxlength="%5$d" /></p>',
				esc_attr( 'ee-faq-' . (int) $index ),
				esc_html( sprintf( /* translators: %d: question number */ __( 'Question %d', 'elite-edge-commerce' ), (int) $index + 1 ) ),
				esc_attr( $name ),
				esc_attr( $row['question'] ),
				(int) self::QUESTION_LENGTH
			);
			printf(
				'<p><label for="%1$s-answer">%2$s</label><br /><textarea class="widefat" rows="4" id="%1$s-answer" name="%3$s[answer]" maxlength="%5$d">%4$s</textarea></p><hr />',
				esc_attr( 'ee-faq-' . (int) $index ),
				esc_html__( 'Answer', 'elite-edge-commerce' ),
				esc_attr( $name ),
				esc_textarea( $row['answer'] ),
				(int) self::ANSWER_LENGTH
			);
		}
	}

	/** @param int|string $post_id */
	public static function save( $post_id ): void {
		$post_id = (int) $post_id;
		$nonce   = isset( $_POST[ self::NONCE ] ) ? sanitize_text_field( wp_unslash( $_POST[ self::NONCE ] ) ) : '';
		if ( '' === $nonce || ! wp_verify_nonce( $nonce, self::NONCE ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- each field is sanitized below.
		$raw  = isset( $_POST[ self::FIELD ] ) && is_array( $_POST[ self::FIELD ] ) ? wp_unslash( $_POST[ self::FIELD ] ) : array();
		$rows = array();
		foreach ( $raw as $row ) {
			if ( ! is_array( $row ) ) {
				continue;
			}
			$question = mb_substr( sanitize_text_field( (string) ( $row['question'] ?? '' ) ), 0, self::QUESTION_LENGTH );
			$answer   = mb_substr( sanitize_textarea_field( (string) ( $row['answer'] ?? '' ) ), 0, self::ANSWER_LENGTH );
			if ( '' === $question || '' === $answer ) {
				continue;
			}
			$rows[] = array(
				'question' => $question,
				'answer'   => $answer,
			);
			if ( count( $rows ) >= self::MAX ) {
				break;
			}
		}

		$before = EE_Product_Contract::faqs_from_meta( get_post_meta( $post_id, EE_Product_Contract::FAQ_META, true ) );
		if ( $rows === $before ) {
			return;
		}
		if ( $rows ) {
			update_post_meta( $post_id, EE_Product_Contract::FAQ_META, $rows );
		} else {
			delete_post_meta( $post_id, EE_Product_Contract::FAQ_META );
		}
		// WooCommerce's save normally queues this too; one delivery per window either way.
		if ( class_exists( 'EE_Storefront_Revalidation', false ) ) {
			EE_Storefront_Revalidation::on_save( $post_id );
		}
	}
}
