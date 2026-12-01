/**
 * Image helpers.
 *
 * Images are resized by Next.js's own image optimizer (/_next/image) on our server,
 * so they are served from www.renewablemirror.com itself. (Jetpack's i0.wp.com CDN was
 * dropped: browsers blocked many of its responses, which forced full-size fallbacks.)
 */

const PHOTON = /^https?:\/\/i[0-3]\.wp\.com\//;

/** Must match images.deviceSizes + images.imageSizes in next.config.ts. */
const ALLOWED_WIDTHS = [96, 200, 320, 480, 800, 1200];

/** Jetpack CDN URL -> the original WordPress file URL (keeps whatever host it points at). */
export function toOrigin(src: string): string {
  if (!src) return src;
  if (PHOTON.test(src)) return "https://" + src.replace(PHOTON, "").replace(/\?.*$/, "");
  return src;
}

/**
 * A WordPress image resized to about `width` px, for plain <img> tags (ads, logos, lightbox).
 * Animated GIFs and non-WordPress images are returned unchanged.
 */
export function sizedImage(src: string, width: number): string {
  if (!src) return src;
  const origin = toOrigin(src);
  if (/\.gif$/i.test(origin)) return origin; // animated GIFs: original file from WordPress, never resized
  if (!origin.includes("/wp-content/")) return origin; // external image (e.g. i.ibb.co): load it directly
  const w = ALLOWED_WIDTHS.find((a) => a >= width) || ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1];
  // trailing slash matches the site's trailingSlash setting (avoids a 308 redirect per image)
  return `/_next/image/?url=${encodeURIComponent(origin)}&w=${w}&q=75`;
}

/** The same image straight from WordPress (used if the optimizer ever fails). Server-side only. */
export function originUrl(src: string): string {
  const wp = (process.env.WORDPRESS_URL || "https://www.renewablemirror.com").replace(/\/$/, "");
  const m = src.match(/^https?:\/\/(?:i[0-3]\.wp\.com\/)?[^/]+(\/wp-content\/[^?#]+)/);
  return m ? wp + m[1] : src;
}
