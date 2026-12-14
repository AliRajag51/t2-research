<?php
/**
 * Plugin Name:       T2 Research Labs — Checkout Brand
 * Description:       Puts the T² Research Labs look (logo, cyan/black palette, Raleway + Figtree) on the NVM Headless Core checkout and thank-you pages. Needs NVM Headless Core with "Use the standalone checkout and receipt template" switched on.
 * Version:           1.0.0
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 *
 * Only filters. Nothing here changes what the checkout does, only how it looks;
 * deactivating it returns the skin to its neutral defaults.
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Same values as the storefront's src/styles/globals.css and .btn-primary. */
add_filter('nvm_checkout_skin_tokens', static function (array $tokens): array {
    return array_merge($tokens, array(
        // Buttons: black, the storefront CTA; hover in the logo's cyan.
        'brand'         => '#080808',
        'brand-hover'   => '#0aa8dc',
        'brand-shadow'  => 'rgba(10,168,220,.45)',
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
        'tint'          => 'rgba(13,195,234,.07)',
        'line'          => '#e1e8ed',
        'line-strong'   => '#cfd8de',
        'focus'         => 'rgba(13,195,234,.22)',

        // Light bar, like the storefront header.
        'bar-bg'        => '#ffffff',
        'bar-ink'       => '#080808',
        'bar-muted'     => '#647078',
        'bar-line'      => '#e1e8ed',

        'font'          => '"Figtree", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        'font-display'  => '"Raleway", "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',

        'bar-h'         => '72px',
        'logo-h'        => '46px',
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
        'name'       => 'T² Research Labs',
        'logo'       => plugins_url('assets/t2-logo.png', __FILE__),
        'home'       => $front . '/',
        'help_url'   => $front . '/contact',
        'help_label' => 'Need help?',
        'footnote'   => 'For research use only. Not for human consumption.',
        'checkout_eyebrow' => 'Checkout',
    ));
});
