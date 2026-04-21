<?php
/**
 * Plugin Name: WP-Blog Tool — Yoast REST Meta
 * Description: Registers Yoast SEO post meta keys with the WordPress REST API
 *   so the WP-Blog publishing pipeline can set them in the same POST /wp/v2/posts
 *   request that creates the draft. Yoast's own REST API is read-only as of 2026
 *   (see https://developer.yoast.com/customization/apis/rest-api/), so this is
 *   the WordPress-native way to make the keys writable from an external client.
 * Version: 1.0
 * Author: WP-Blog tool (Reddcoin)
 *
 * Source of truth: /home/john/Projects/WP-Blog/wp-mu-plugins/wp-blog-yoast-rest.php
 * Deployed to:    /var/www/html/wp-content/mu-plugins/wp-blog-yoast-rest.php
 *
 * Safe to remove: deleting this file just makes the Yoast meta keys read-only
 * via REST again. No data is changed.
 */

if (!defined('ABSPATH')) exit;

add_action('init', function () {
    $keys = [
        '_yoast_wpseo_title',
        '_yoast_wpseo_metadesc',
        '_yoast_wpseo_focuskw',
        '_yoast_wpseo_canonical',
        '_yoast_wpseo_meta-robots-noindex',
        '_yoast_wpseo_meta-robots-nofollow',
    ];
    foreach ($keys as $key) {
        register_post_meta('post', $key, [
            'show_in_rest'  => true,
            'single'        => true,
            'type'          => 'string',
            'auth_callback' => function () { return current_user_can('edit_posts'); },
        ]);
    }
});
