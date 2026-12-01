<?php
/**
 * Plugin Name: Renewable Mirror – Headless (Next.js) Bridge
 * Description: Connects WordPress to the Next.js frontend: ads endpoint (header/sidebar/home banners), instant cache refresh on publish/update, correct "View post" / preview links, and (optionally) redirects visitors of the CMS domain to the public site.
 * Version:     1.1.0
 * Author:      Renewable Mirror
 *
 * Setup — add to wp-config.php (above "That's all, stop editing!"):
 *
 *   define( 'RM_FRONTEND_URL', 'https://www.renewablemirror.com' );   // the Next.js site
 *   define( 'RM_REVALIDATE_SECRET', 'same-value-as-REVALIDATE_SECRET-in-Next' );
 *   define( 'RM_REDIRECT_FRONTEND', true ); // only AFTER WordPress has moved to cms.renewablemirror.com
 *
 * Install: copy this file to wp-content/mu-plugins/ (always active) or wp-content/plugins/ and activate.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function rm_frontend_url() {
	return defined( 'RM_FRONTEND_URL' ) ? untrailingslashit( RM_FRONTEND_URL ) : '';
}

/**
 * Tell Next.js to refresh its cache.
 */
function rm_revalidate( array $paths = array() ) {
	$front = rm_frontend_url();
	if ( ! $front || ! defined( 'RM_REVALIDATE_SECRET' ) ) {
		return;
	}
	wp_remote_post(
		$front . '/api/revalidate/',
		array(
			'timeout'  => 5,
			'blocking' => false, // don't slow down the editor
			'headers'  => array(
				'Content-Type'        => 'application/json',
				'x-revalidate-secret' => RM_REVALIDATE_SECRET,
			),
			'body'     => wp_json_encode( array( 'paths' => array_values( array_unique( $paths ) ) ) ),
		)
	);
}

function rm_path_of( $url ) {
	$path = wp_parse_url( $url, PHP_URL_PATH );
	return $path ? $path : '/';
}

// Posts & pages: publish, update, unpublish, trash.
add_action(
	'transition_post_status',
	function ( $new_status, $old_status, $post ) {
		if ( wp_is_post_revision( $post ) || wp_is_post_autosave( $post ) ) {
			return;
		}
		if ( ! in_array( $post->post_type, array( 'post', 'page' ), true ) ) {
			return;
		}
		if ( 'publish' !== $new_status && 'publish' !== $old_status ) {
			return; // drafts don't affect the public site
		}
		rm_revalidate( array( '/', rm_path_of( get_permalink( $post ) ) ) );
	},
	10,
	3
);

// Updating an already-published post (status stays "publish").
add_action(
	'post_updated',
	function ( $post_id, $after, $before ) {
		if ( 'publish' === $after->post_status && 'publish' === $before->post_status && in_array( $after->post_type, array( 'post', 'page' ), true ) ) {
			rm_revalidate( array( '/', rm_path_of( get_permalink( $post_id ) ) ) );
		}
	},
	10,
	3
);

// Categories, tags, menus.
foreach ( array( 'created_term', 'edited_term', 'delete_term', 'wp_update_nav_menu' ) as $hook ) {
	add_action(
		$hook,
		function () {
			rm_revalidate( array( '/' ) );
		}
	);
}

// Ads changed: Elementor templates (header ads), widgets (sidebar ads).
add_action(
	'save_post_elementor_library',
	function () {
		rm_ads_flush();
		rm_revalidate( array( '/' ) );
	}
);
foreach ( array( 'update_option_sidebars_widgets', 'update_option_widget_custom_html', 'update_option_widget_media_image', 'update_option_widget_text', 'update_option_widget_block' ) as $hook ) {
	add_action(
		$hook,
		function () {
			rm_ads_flush();
			rm_revalidate( array( '/' ) );
		}
	);
}
add_action( 'save_post', 'rm_ads_flush' );

/**
 * ADS ENDPOINT: GET /wp-json/rm/v1/ads
 *
 * Returns the rendered HTML of every place ads are managed today, so the
 * Next.js site shows exactly the same banners. Nothing about how ads are
 * edited changes:
 *   header         Elementor header template   (RM_ADS_HEADER_TEMPLATE, default 2390)
 *   header_mobile  Elementor mobile header     (RM_ADS_MOBILE_TEMPLATE, default 4936)
 *   sidebar        all widget areas (Appearance → Widgets)
 *   home           the front page (banners, popup, client logos)
 *   adsense_client AdSense publisher id from Site Kit (if connected)
 */
function rm_ads_flush() {
	delete_transient( 'rm_ads_payload' );
}

function rm_render_elementor( $id ) {
	$id = (int) $id;
	if ( ! $id || ! get_post( $id ) ) {
		return '';
	}
	if ( class_exists( '\Elementor\Plugin' ) ) {
		return (string) \Elementor\Plugin::instance()->frontend->get_builder_content_for_display( $id, false );
	}
	return apply_filters( 'the_content', get_post_field( 'post_content', $id ) );
}

function rm_render_sidebars() {
	global $wp_registered_sidebars;
	$html = '';
	foreach ( array_keys( (array) $wp_registered_sidebars ) as $sidebar_id ) {
		if ( is_active_sidebar( $sidebar_id ) ) {
			ob_start();
			dynamic_sidebar( $sidebar_id );
			$html .= '<div data-sidebar="' . esc_attr( $sidebar_id ) . '">' . ob_get_clean() . '</div>';
		}
	}
	return $html;
}

function rm_adsense_client() {
	if ( defined( 'RM_ADSENSE_CLIENT' ) ) {
		return RM_ADSENSE_CLIENT;
	}
	$settings = get_option( 'googlesitekit_adsense_settings' );
	if ( is_array( $settings ) && ! empty( $settings['clientID'] ) ) {
		return $settings['clientID'];
	}
	return '';
}

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'rm/v1',
			'/ads',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true', // public: same banners every visitor already sees
				'callback'            => function () {
					$payload = get_transient( 'rm_ads_payload' );
					if ( ! is_array( $payload ) ) {
						$front   = (int) get_option( 'page_on_front' );
						$payload = array(
							'header'         => rm_render_elementor( defined( 'RM_ADS_HEADER_TEMPLATE' ) ? RM_ADS_HEADER_TEMPLATE : 2390 ),
							'header_mobile'  => rm_render_elementor( defined( 'RM_ADS_MOBILE_TEMPLATE' ) ? RM_ADS_MOBILE_TEMPLATE : 4936 ),
							'sidebar'        => rm_render_sidebars(),
							'home'           => $front ? rm_render_elementor( $front ) : '',
							'adsense_client' => rm_adsense_client(),
							'generated_at'   => gmdate( 'c' ),
						);
						set_transient( 'rm_ads_payload', $payload, 10 * MINUTE_IN_SECONDS );
					}
					return rest_ensure_response( $payload );
				},
			)
		);
	}
);

/**
 * "View post" links in wp-admin point to the Next.js site.
 */
add_filter(
	'post_link',
	'rm_admin_frontend_link',
	99
);
add_filter( 'page_link', 'rm_admin_frontend_link', 99 );
function rm_admin_frontend_link( $url ) {
	$front = rm_frontend_url();
	if ( ! $front || ! is_admin() || wp_doing_ajax() ) {
		return $url;
	}
	return $front . rm_path_of( $url );
}

/**
 * After WordPress moves to cms.renewablemirror.com, send normal visitors
 * to the public Next.js site (admin, REST API, GraphQL, feeds, uploads keep working).
 */
add_action(
	'template_redirect',
	function () {
		if ( ! defined( 'RM_REDIRECT_FRONTEND' ) || ! RM_REDIRECT_FRONTEND ) {
			return;
		}
		$front = rm_frontend_url();
		if ( ! $front || is_user_logged_in() || is_feed() || is_preview() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
			return;
		}
		if ( function_exists( 'is_graphql_http_request' ) && is_graphql_http_request() ) {
			return;
		}
		// The Next.js server itself must still be able to read pages (ads fallback, previews).
		$ua = isset( $_SERVER['HTTP_USER_AGENT'] ) ? (string) wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) : '';
		if ( false !== strpos( $ua, 'RenewableMirror-NextFrontend' ) ) {
			return;
		}
		$uri = isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '/';
		wp_redirect( $front . $uri, 301 );
		exit;
	},
	1
);
