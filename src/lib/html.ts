import { LEGACY_HOSTS, WP_URL } from "./config";

const hostAlt = LEGACY_HOSTS.map((h) => h.replace(/\./g, "\\.")).join("|");

// https://www.renewablemirror.com/wp-content/...
const ASSET_RE = new RegExp(`https?://(?:${hostAlt})/(wp-content|wp-includes)/`, "g");
// same, JSON-escaped inside Elementor data attributes: https:\/\/www.renewablemirror.com\/wp-content\/
const ASSET_ESC_RE = new RegExp(`https?:\\\\/\\\\/(?:${hostAlt})\\\\/(wp-content|wp-includes)\\\\/`, "g");
// i0.wp.com/www.renewablemirror.com/wp-content/... (Jetpack CDN pulls from the original host)
const PHOTON_RE = new RegExp(`(https?://i[0-3]\\.wp\\.com/)(?:${hostAlt})/`, "g");
// links to pages on the old site: href="https://www.renewablemirror.com/foo/" -> href="/foo/"
const LINK_RE = new RegExp(`(href=["'])https?://(?:${hostAlt})(/[^"']*)?(["'])`, "g");

const wpHostPath = WP_URL.replace(/^https?:\/\//, "");

/** Rewrites URLs inside WordPress HTML so links stay on the Next.js site and assets load from the CMS. */
export function rewriteHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(ASSET_RE, (_m, dir) => `${WP_URL}/${dir}/`)
    .replace(ASSET_ESC_RE, (_m, dir) => `${WP_URL.replace(/\//g, "\\/")}\\/${dir}\\/`)
    .replace(PHOTON_RE, (_m, cdn) => `${cdn}${wpHostPath}/`)
    .replace(LINK_RE, (m, pre, path = "/", post) => {
      if (/^\/(wp-content|wp-includes|wp-admin|wp-json|feed)\b/.test(path)) return m;
      return `${pre}${path}${post}`;
    });
}

/**
 * Fixes one image/file URL: old or broken hosts -> the current WordPress host
 * (directly or through the Jetpack CDN). Used for ads, logos and gallery photos.
 */
export function normalizeAssetUrl(url: string): string {
  if (!url) return url;
  return url
    .replace(ASSET_RE, (_m, dir) => `${WP_URL}/${dir}/`)
    .replace(PHOTON_RE, (_m, cdn) => `${cdn}${wpHostPath}/`);
}

/** Turns a WordPress permalink into a path on this site. */
export function toPath(url: string): string {
  if (!url) return "/";
  if (url.startsWith("#") || url.startsWith("/")) return url;
  try {
    const u = new URL(url);
    if (LEGACY_HOSTS.includes(u.hostname)) return u.pathname + u.search + u.hash;
  } catch {
    /* not a URL */
  }
  return url;
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", raquo: "»", laquo: "«",
};

export function decodeEntities(s: string): string {
  return (s || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function stripTags(html: string): string {
  return decodeEntities((html || "").replace(/<[^>]*>/g, " ").replace(/\[[^\]]*\]/g, "")).replace(/\s+/g, " ").trim();
}

export function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n) > 0 ? s.lastIndexOf(" ", n) : n) + "…";
}

export function formatDate(iso: string): string {
  return new Date(iso + (iso.endsWith("Z") ? "" : "Z")).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

/** Article text must not contain a second <h1> (the page title is the only one) – turn them into <h2>. */
export function demoteH1(html: string): string {
  return html.replace(/<(\/?)h1(?=[\s>])/gi, "<$1h2");
}
