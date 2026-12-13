<?php
/**
 * The product research editor: a "Storefront research details" box on the
 * WooCommerce product screen, where the SEO team fills the facts the
 * storefront's product page prints without a developer (SEO Dev Spec D10):
 * CAS number, sequence, molecular formula, molecular weight, storage and
 * handling, the current batch's number and test date, and the research notes
 * (blog posts) the product links to.
 *
 * The research summary itself is the product's own description, and the
 * certificate PDF stays where it is (`_lab_test_url`); this box adds only
 * what has no field yet.
 *
 * Saved as `_ee_product_research` post meta, plain text; EE_Product_Contract
 * publishes it as `extensions.ee.research`. Saving the product sends the
 * usual `ee.product` webhook, so the storefront page refreshes. Admin only:
 * nothing here runs on a storefront read. The storefront screens every value
 * against its compliance rules and withholds one that fails.
 */

defined( 'ABSPATH' ) || exit;

final class EE_Product_Research {

	const NONCE = 'ee_product_research_nonce';
	const FIELD = 'ee_product_research';
	/** How many published posts the related-notes list offers, newest first. */
	const POST_CHOICES = 200;

	public static function boot(): void {
		add_action( 'add_meta_boxes_product', array( self::class, 'add_box' ) );
		// Before WooCommerce's own product save (priority 10), so the save that
		// queues the `ee.product` webhook already sees the new values.
		add_action( 'woocommerce_process_product_meta', array( self::class, 'save' ), 5, 1 );
	}

	public static function add_box(): void {
		add_meta_box(
			'ee-product-research',
			__( 'Storefront research details', 'elite-edge-commerce' ),
			array( self::class, 'render' ),
			'product',
			'normal',
			'default'
		);
	}

	/** @param WP_Post $post */
	public static function render( $post ): void {
		$values = EE_Product_Contract::research_from_meta( get_post_meta( $post->ID, EE_Product_Contract::RESEARCH_META, true ) );

		wp_nonce_field( self::NONCE, self::NONCE );
		echo '<p class="description">' . esc_html__( 'Shown on this product\'s storefront page, under "Specifications". Leave a field empty to hide it. Research use only: no dosing, administration, benefits, results or health claims. A value that breaks these rules is not shown. The research summary is the product description above; the certificate PDF stays in its own field.', 'elite-edge-commerce' ) . '</p>';

		foreach ( EE_Product_Contract::RESEARCH_TEXT_FIELDS as $key => $field ) {
			$id    = 'ee-research-' . $key;
			$name  = self::FIELD . '[' . $key . ']';
			$label = self::label( $key );
			if ( 'storage' === $key || 'sequence' === $key ) {
				printf(
					'<p><label for="%1$s"><strong>%2$s</strong></label><br /><textarea class="widefat" rows="3" id="%1$s" name="%3$s" maxlength="%5$d">%4$s</textarea></p>',
					esc_attr( $id ),
					esc_html( $label ),
					esc_attr( $name ),
					esc_textarea( $values[ $key ] ),
					(int) $field
				);
				continue;
			}
			printf(
				'<p><label for="%1$s"><strong>%2$s</strong></label><br /><input type="%6$s" class="widefat" id="%1$s" name="%3$s" value="%4$s" maxlength="%5$d" /></p>',
				esc_attr( $id ),
				esc_html( $label ),
				esc_attr( $name ),
				esc_attr( $values[ $key ] ),
				(int) $field,
				'tested' === $key ? 'date' : 'text'
			);
		}

		$chosen = array_map( 'intval', $values['post_ids'] );
		$posts  = get_posts(
			array(
				'post_type'        => 'post',
				'post_status'      => 'publish',
				'numberposts'      => self::POST_CHOICES,
				'orderby'          => 'date',
				'order'            => 'DESC',
				'suppress_filters' => true,
			)
		);
		echo '<p><label for="ee-research-posts"><strong>' . esc_html__( 'Related research notes', 'elite-edge-commerce' ) . '</strong></label><br />';
		echo '<select multiple size="8" class="widefat" id="ee-research-posts" name="' . esc_attr( self::FIELD ) . '[post_ids][]">';
		foreach ( $posts as $item ) {
			printf(
				'<option value="%1$d"%2$s>%3$s</option>',
				(int) $item->ID,
				in_array( (int) $item->ID, $chosen, true ) ? ' selected' : '',
				esc_html( get_the_title( $item ) )
			);
		}
		echo '</select><br /><span class="description">' . esc_html__( 'Hold Ctrl (Cmd on a Mac) to choose several. Each note links to this product and this product to each note.', 'elite-edge-commerce' ) . '</span></p>';
	}

	private static function label( string $key ): string {
		switch ( $key ) {
			case 'cas':
				return __( 'CAS number', 'elite-edge-commerce' );
			case 'sequence':
				return __( 'Sequence', 'elite-edge-commerce' );
			case 'formula':
				return __( 'Molecular formula', 'elite-edge-commerce' );
			case 'weight':
				return __( 'Molecular weight (e.g. 1419.53 g/mol)', 'elite-edge-commerce' );
			case 'storage':
				return __( 'Storage and handling', 'elite-edge-commerce' );
			case 'batch':
				return __( 'Current batch number (as printed on the certificate)', 'elite-edge-commerce' );
			case 'tested':
				return __( 'Current batch test date', 'elite-edge-commerce' );
		}
		return $key;
	}

	/** @param int|string $post_id */
	public static function save( $post_id ): void {
		$post_id = (int) $post_id;
		$nonce   = isset( $_POST[ self::NONCE ] ) ? sanitize_text_field( wp_unslash( $_POST[ self::NONCE ] ) ) : '';
		if ( '' === $nonce || ! wp_verify_nonce( $nonce, self::NONCE ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- each field is sanitized below.
		$raw    = isset( $_POST[ self::FIELD ] ) && is_array( $_POST[ self::FIELD ] ) ? wp_unslash( $_POST[ self::FIELD ] ) : array();
		$values = array();
		foreach ( EE_Product_Contract::RESEARCH_TEXT_FIELDS as $key => $length ) {
			$value = is_scalar( $raw[ $key ] ?? null ) ? (string) $raw[ $key ] : '';
			$value = in_array( $key, array( 'storage', 'sequence' ), true ) ? sanitize_textarea_field( $value ) : sanitize_text_field( $value );
			if ( 'tested' === $key && '' !== $value && ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $value ) ) {
				$value = '';
			}
			$values[ $key ] = mb_substr( trim( $value ), 0, $length );
		}
		$ids = array();
		foreach ( is_array( $raw['post_ids'] ?? null ) ? $raw['post_ids'] : array() as $id ) {
			$id = absint( $id );
			if ( $id > 0 && 'post' === get_post_type( $id ) && ! in_array( $id, $ids, true ) ) {
				$ids[] = $id;
			}
			if ( count( $ids ) >= EE_Product_Contract::RESEARCH_MAX_POSTS ) {
				break;
			}
		}
		$values['post_ids'] = $ids;

		$before = EE_Product_Contract::research_from_meta( get_post_meta( $post_id, EE_Product_Contract::RESEARCH_META, true ) );
		if ( $values === $before ) {
			return;
		}
		$empty = '' === implode( '', array_intersect_key( $values, EE_Product_Contract::RESEARCH_TEXT_FIELDS ) ) && ! $ids;
		if ( $empty ) {
			delete_post_meta( $post_id, EE_Product_Contract::RESEARCH_META );
		} else {
			update_post_meta( $post_id, EE_Product_Contract::RESEARCH_META, $values );
		}
		// WooCommerce's save normally queues this too; one delivery per window either way.
		if ( class_exists( 'EE_Storefront_Revalidation', false ) ) {
			EE_Storefront_Revalidation::on_save( $post_id );
		}
	}
}
