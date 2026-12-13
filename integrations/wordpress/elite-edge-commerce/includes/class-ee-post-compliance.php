<?php
/**
 * Storefront compliance for blog posts, decided in WordPress (0.13.0).
 *
 * The storefront screens every post for wording a research-use-only shop must
 * not publish (doses, administration, benefits, protocols, drug brands) and
 * hides a post that has any. Before 0.13.0 the editor could not see that a
 * post was hidden, and a sentence the check misread needed a developer.
 *
 * Now the post screen has a "Storefront compliance" box listing what the
 * check flags in the saved post, with a "Compliance reviewed" tick box. A
 * ticked post is shown on the storefront even when flagged: the editor has
 * read the flagged wording and accepts it. The Posts list has a "Storefront"
 * column saying whether each published post is shown or hidden.
 *
 * The tick is `_ee_compliance_reviewed` post meta, published to the REST API
 * (`meta._ee_compliance_reviewed` on `wp/v2/posts`) where the storefront
 * reads it. Saving the post sends the usual `ee.content` webhook, so the
 * storefront refreshes when Storefront sync is configured.
 *
 * The word lists below are a copy of the storefront's (src/lib/blog.ts
 * PROHIBITED and PERMITTED), kept equal by tests/blog.test.ts. The
 * storefront makes the decision; this copy only explains it.
 */

defined( 'ABSPATH' ) || exit;

final class EE_Post_Compliance {

	const META   = '_ee_compliance_reviewed';
	const NONCE  = 'ee_post_compliance_nonce';
	const FIELD  = 'ee_compliance_reviewed';
	const COLUMN = 'ee_storefront';

	/* BEGIN STOREFRONT RULES (generated from src/lib/blog.ts; do not edit by hand) */
	const PROHIBITED = array(
		'dosing' => '/\\b(dose|doses|dosing|dosage|dosages|mcg\\/kg|mg\\/kg|per day|daily amount)\\b/i',
		'administration' => '/\\b(inject\\w*|subcutaneous\\w*|intramuscular\\w*|syringe\\w*|injection sites?|reconstitut\\w* for injection)\\b/i',
		'outcomes' => '/\\b(benefit\\w*|side[- ]effects?|weight[- ]loss|fat[- ]loss|muscle (gain|growth)|anti-?ag(e|ing)|healing|heals?|recovery|libido|results in (humans|people|patients))\\b/i',
		'cycles/protocols' => '/\\b(cycles? (on|off)|stack(ing)? protocol|protocols? for (humans|people|use))\\b/i',
		'drug comparisons' => '/\\b(ozempic|wegovy|mounjaro|zepbound|semaglutide pens?|tirzepatide pens?)\\b/i',
	);
	const PERMITTED = array(
		'/\\bnot for human consumption, injection, ingestion\\b/i',
		'/\\bnot a medicine, supplement, or injectable for people or animals\\b/i',
		'/\\bsterile (?:needles? and )?syringes?(?: and needles?)?\\b/i',
		'/\\bcan i get dosing(?: or administration)? guidance\\?/i',
		'/\\bwe do not provide dosing or administration guidance\\b/i',
		'/\\bfaster blood-flow recovery in a rat hind limb ischemia model\\b/i',
		'/\\baccelerates the blood flow recovery and vessel number in rats with hind limb ischemia\\b/i',
		'/\\bthymosin beta4 accelerates wound healing\\b/i',
		'/\\benhanced wound healing in a rat full thickness wound model\\b/i',
		'/\\bsubcutaneous wound chambers in rats\\b/i',
		'/\\bapproved as a single-dose diagnostic agent\\b/i',
		'/\\bdo not establish clinical benefits\\b/i',
		'/\\bpreclinical findings, not established clinical benefits\\b/i',
		'/\\bnot for human or veterinary consumption, injection, (?:infusion, )?ingestion\\b/i',
		'/\\bnot sterile or formulated for injection\\b/i',
		'/\\bclean needle and syringe\\b/i',
		'/\\bintravenous infusions and injections (?:exceeding|over) 100 ml within a 12-hour period are prohibited\\b/i',
		'/\\blipotropic preparations are commonly discussed in an injection context\\b/i',
		'/\\bthe separate question of whether lipotropic injections do anything useful in humans\\b/i',
		'/\\bcannot support a dose-response design\\b/i',
		'/\\bnot that supplying extra confers a benefit\\b/i',
		'/\\bscoring weight loss, colonic histology and myeloperoxidase activity\\b/i',
		'/\\bdoses of kisspeptin that produced robust lh and fsh release in wild-type mice\\b/i',
		'/\\bin rats, lr3-igf-i kept superior potency to igf-i when given by injection\\b/i',
		'/\\bis maintained when administered by injection\\b/i',
		'/\\ba single subcutaneous injection of cjc-1295 with dac produced dose-dependent increases in mean plasma growth hormone\\b/i',
	);
	/* END STOREFRONT RULES */

	public static function boot(): void {
		// Registered on every request: the storefront reads it anonymously
		// through the REST API.
		add_action( 'init', array( self::class, 'register_meta' ) );

		if ( is_admin() ) {
			add_action( 'add_meta_boxes_post', array( self::class, 'add_box' ) );
			add_action( 'save_post_post', array( self::class, 'save' ), 10, 1 );
			add_filter( 'manage_post_posts_columns', array( self::class, 'add_column' ) );
			add_action( 'manage_post_posts_custom_column', array( self::class, 'render_column' ), 10, 2 );
		}
	}

	public static function register_meta(): void {
		register_post_meta(
			'post',
			self::META,
			array(
				'type'          => 'boolean',
				'single'        => true,
				'default'       => false,
				'show_in_rest'  => true,
				'auth_callback' => static function ( $allowed, $meta_key, $post_id ) {
					return current_user_can( 'edit_post', (int) $post_id );
				},
			)
		);
	}

	/**
	 * What the storefront's check finds in a post: label => the words it
	 * matched, after the permitted research-use wording is set aside.
	 *
	 * @param WP_Post $post
	 * @return array<string, string[]>
	 */
	public static function issues( $post ): array {
		$text = $post->post_title . ' ' . $post->post_excerpt . ' ' . self::plain( (string) $post->post_content );
		foreach ( self::PERMITTED as $pattern ) {
			$text = (string) preg_replace( $pattern, ' ', $text );
		}
		$found = array();
		foreach ( self::PROHIBITED as $label => $pattern ) {
			if ( preg_match_all( $pattern, $text, $matches ) ) {
				$words           = array_unique( array_map( 'strtolower', $matches[0] ) );
				$found[ $label ] = array_slice( array_values( $words ), 0, 8 );
			}
		}
		return $found;
	}

	public static function reviewed( int $post_id ): bool {
		return (bool) get_post_meta( $post_id, self::META, true );
	}

	/** The same text the storefront checks: tags, scripts and entities out. */
	private static function plain( string $html ): string {
		$text = (string) preg_replace( '/<(script|style)[\s\S]*?<\/\1>/i', ' ', $html );
		$text = (string) preg_replace( '/<[^>]+>/', ' ', $text );
		$text = (string) preg_replace( '/&[a-z#0-9]+;/i', ' ', $text );
		return trim( (string) preg_replace( '/\s+/', ' ', $text ) );
	}

	/* ------------------------------------------------------------ Meta box */

	public static function add_box(): void {
		add_meta_box(
			'ee-post-compliance',
			__( 'Storefront compliance', 'elite-edge-commerce' ),
			array( self::class, 'render' ),
			'post',
			'side',
			'high'
		);
	}

	/** @param WP_Post $post */
	public static function render( $post ): void {
		wp_nonce_field( self::NONCE, self::NONCE );
		$issues   = self::issues( $post );
		$reviewed = self::reviewed( (int) $post->ID );

		if ( ! $issues ) {
			echo '<p>' . esc_html__( 'No flagged wording in the saved post. It will be shown on the website.', 'elite-edge-commerce' ) . '</p>';
		} else {
			echo '<p style="color:#b32d2e"><strong>' . esc_html__( 'The website hides this post unless it is marked reviewed. Flagged wording:', 'elite-edge-commerce' ) . '</strong></p><ul style="margin-left:1em;list-style:disc">';
			foreach ( $issues as $label => $words ) {
				printf( '<li><strong>%1$s</strong>: %2$s</li>', esc_html( $label ), esc_html( implode( ', ', $words ) ) );
			}
			echo '</ul><p class="description">' . esc_html__( 'Research use only: no dosing, administration, benefits, results or drug-brand comparisons. Reword it, or tick the box if the wording only rules a use out or describes a cited study.', 'elite-edge-commerce' ) . '</p>';
		}

		printf(
			'<p><label><input type="checkbox" name="%1$s" value="1"%2$s /> %3$s</label></p>',
			esc_attr( self::FIELD ),
			checked( $reviewed, true, false ),
			esc_html__( 'Compliance reviewed: show on the website even if flagged', 'elite-edge-commerce' )
		);
		echo '<p class="description">' . esc_html__( 'The list updates after saving and reloading the post.', 'elite-edge-commerce' ) . '</p>';
	}

	/** @param int|string $post_id */
	public static function save( $post_id ): void {
		$post_id = (int) $post_id;
		$nonce   = isset( $_POST[ self::NONCE ] ) ? sanitize_text_field( wp_unslash( $_POST[ self::NONCE ] ) ) : '';
		if ( '' === $nonce || ! wp_verify_nonce( $nonce, self::NONCE ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		if ( wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
			return;
		}
		if ( ! empty( $_POST[ self::FIELD ] ) ) {
			update_post_meta( $post_id, self::META, true );
		} else {
			delete_post_meta( $post_id, self::META );
		}
	}

	/* -------------------------------------------------------- Posts column */

	/** @param array<string, string> $columns */
	public static function add_column( $columns ): array {
		$columns[ self::COLUMN ] = __( 'Storefront', 'elite-edge-commerce' );
		return $columns;
	}

	/**
	 * @param string $column
	 * @param int    $post_id
	 */
	public static function render_column( $column, $post_id ): void {
		if ( self::COLUMN !== $column ) {
			return;
		}
		$post = get_post( (int) $post_id );
		if ( ! $post instanceof WP_Post ) {
			return;
		}
		if ( 'publish' !== $post->post_status ) {
			echo '<span style="color:#646970">' . esc_html__( 'Not published', 'elite-edge-commerce' ) . '</span>';
			return;
		}
		$issues = self::issues( $post );
		if ( ! $issues ) {
			echo '<span style="color:#008a20">' . esc_html__( 'Shown', 'elite-edge-commerce' ) . '</span>';
		} elseif ( self::reviewed( (int) $post->ID ) ) {
			echo '<span style="color:#008a20">' . esc_html__( 'Shown (reviewed)', 'elite-edge-commerce' ) . '</span>';
		} else {
			printf(
				'<span style="color:#b32d2e"><strong>%1$s</strong></span><br /><small>%2$s</small>',
				esc_html__( 'Hidden: flagged wording', 'elite-edge-commerce' ),
				esc_html( implode( ', ', array_keys( $issues ) ) )
			);
		}
	}
}
