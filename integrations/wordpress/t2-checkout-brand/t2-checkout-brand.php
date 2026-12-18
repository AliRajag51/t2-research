<?php
/**
 * Plugin Name:       T2 Research Labs — Checkout Brand
 * Description:       Puts the T² Research Labs look (logo, cyan/black palette, Raleway + Figtree, slim header with "Back to shop", slim footer) on the NVM Headless Core checkout and thank-you pages. Needs NVM Headless Core 2.7.5+ with "Use the standalone checkout and receipt template" switched on.
 * Version:           1.1.0
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 *
 * Only filters and one stylesheet. Nothing here changes what the checkout does,
 * only how it looks; deactivating it returns the skin to Core's neutral defaults.
 * NVM Headless Core itself is not modified.
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Same values as the storefront's src/styles/globals.css. */
add_filter('nvm_checkout_skin_tokens', static function (array $tokens): array {
    return array_merge($tokens, array(
        // Buttons: black, the storefront CTA; hover in the logo's cyan.
        'brand'         => '#080808',
        'brand-hover'   => '#0aa8dc',
        'brand-shadow'  => 'rgba(13,195,234,.55)',
        'on-brand'      => '#ffffff',
        'on-brand-soft' => 'rgba(255,255,255,.72)',

        'accent'        => '#0dc3ea',
        'accent-deep'   => '#007f9c',
        'accent-line'   => 'rgba(13,195,234,.28)',

        'ink'           => '#080808',
        'muted'         => '#647078',
        'muted-soft'    => 'rgba(100,112,120,.85)',
        'page'          => '#f5f9fb',
        'surface'       => '#ffffff',
        'tint'          => 'rgba(13,195,234,.06)',
        'line'          => '#e1e8ed',
        'line-strong'   => '#cfd8de',
        'focus'         => 'rgba(13,195,234,.22)',

        'font'          => '"Figtree", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        'font-display'  => '"Raleway", "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        'h1'            => 'clamp(26px, 3vw, 34px)',
    ));
});

add_filter('nvm_checkout_skin_webfont', static function (): string {
    return 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Raleway:wght@600;700;800&display=swap';
});

add_filter('nvm_checkout_skin_brand', static function (array $brand): array {
    $front = class_exists('NVM_Headless_Bridge')
        ? untrailingslashit(NVM_Headless_Bridge::frontend_url())
        : 'https://www.t2researchlabs.com';

    return array_merge($brand, array(
        'show_bar'   => true,
        'show_title' => true,
        'name'       => 'T² Research Labs',
        'logo'       => plugins_url('assets/t2-logo.png', __FILE__),
        'home'       => $front . '/',
        // The header's right-hand link. Core's own return route: it sends the
        // shopper back to the storefront with their cart re-attached
        // (/api/cart/adopt), the same target as Core's floating return link.
        'help_url'   => home_url('/?nvm-cart-return=1'),
        'help_label' => 'Back to shop',
        'footnote'   => 'For research use only. Not for human consumption.',
        'checkout_eyebrow' => 'Secure checkout',
        'checkout_title'   => 'Checkout',
        'checkout_sub'     => 'Your details are encrypted and used only to process and ship this order.',
    ));
});

/* Loaded after Core's checkout-skin.css, and only where Core loaded it. */
add_action('wp_enqueue_scripts', static function (): void {
    if (!wp_style_is('nvm-checkout-skin', 'enqueued')) {
        return;
    }

    $file = __DIR__ . '/assets/t2-checkout.css';

    wp_enqueue_style(
        't2-checkout-brand',
        plugins_url('assets/t2-checkout.css', __FILE__),
        array('nvm-checkout-skin'),
        file_exists($file) ? (string) filemtime($file) : '1.1.0'
    );
}, 30);
