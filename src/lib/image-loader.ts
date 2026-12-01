/**
 * next/image loader that uses Jetpack's free image CDN (i0.wp.com), which the
 * WordPress site already uses. Images are resized + converted to WebP at the
 * edge, so the Next.js server does no image processing at all.
 */
const PHOTON = /^https?:\/\/i[0-3]\.wp\.com\//;

export default function photonLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (!/^https?:\/\//.test(src)) return src; // local /public files
  const q = quality || 75;

  if (PHOTON.test(src)) {
    const u = new URL(src);
    // drop any existing size params, keep the rest (e.g. ssl=1)
    ["w", "h", "fit", "resize", "quality"].forEach((p) => u.searchParams.delete(p));
    u.searchParams.set("w", String(width));
    u.searchParams.set("quality", String(q));
    return u.toString();
  }

  if (/\.(gif|svg)(\?|$)/i.test(src)) return src; // keep animations / vectors as-is
  if (!src.includes("/wp-content/")) return src; // not a WordPress upload (e.g. YouTube thumbnails)
  const bare = src.replace(/^https?:\/\//, "").replace(/\?.*$/, "");
  return `https://i0.wp.com/${bare}?w=${width}&quality=${q}&ssl=1`;
}

/** The same image straight from WordPress (used if the CDN fails). */
export function originUrl(src: string): string {
  const wp = (process.env.WORDPRESS_URL || "https://www.renewablemirror.com").replace(/\/$/, "");
  const m = src.match(/^https?:\/\/(?:i[0-3]\.wp\.com\/)?[^/]+(\/wp-content\/[^?#]+)/);
  return m ? wp + m[1] : src;
}
