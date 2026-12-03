import type { Metadata } from "next";
import { LEGACY_HOSTS, LOGO_URL, SITE_NAME, SITE_URL } from "./config";
import { decodeEntities, truncate } from "./html";
import { enrichJsonLd } from "./sponsored";
import { getRankMathHead, type Post } from "./wp";

const hostAlt = LEGACY_HOSTS.map((h) => h.replace(/\./g, "\\.")).join("|");
// page URLs on the old/CMS host, excluding uploads (images must stay on the CMS)
const PAGE_URL_RE = new RegExp(`https?://(?:${hostAlt})(?!/wp-content)`, "g");
const PAGE_URL_ESC_RE = new RegExp(`https?:\\\\/\\\\/(?:${hostAlt})(?!\\\\/wp-content)`, "g");
const SITE_ESC = SITE_URL.replace(/\//g, "\\/");

/** Point canonical/og/schema URLs at the Next.js site (but leave image URLs on the CMS). */
function toSiteUrls(s: string) {
  return s.replace(PAGE_URL_RE, SITE_URL).replace(PAGE_URL_ESC_RE, SITE_ESC);
}

function attr(tag: string, name: string) {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? decodeEntities(m[2] ?? m[3] ?? "") : undefined;
}

export type Seo = { metadata: Metadata; jsonLd: string[] };

/** Converts Rank Math's <head> HTML into Next.js Metadata + JSON-LD blocks. */
function parseHead(rawHead: string, path: string): Seo {
  const head = toSiteUrls(rawHead);
  const meta: Record<string, string[]> = {};
  for (const tag of head.match(/<meta\s[^>]*>/gi) || []) {
    const key = attr(tag, "property") || attr(tag, "name");
    const content = attr(tag, "content");
    if (key && content !== undefined) (meta[key] ||= []).push(content);
  }
  const one = (k: string) => meta[k]?.[0];
  const title = decodeEntities(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "");
  const canonicalTag = (head.match(/<link\s[^>]*rel=["']canonical["'][^>]*>/i) || [])[0];
  const canonical = canonicalTag ? attr(canonicalTag, "href") : undefined;
  const jsonLd = Array.from(head.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)).map((m) => m[1].trim());

  const images = (meta["og:image"] || []).map((url) => ({ url }));
  const metadata: Metadata = {
    title: { absolute: title || SITE_NAME },
    description: one("description"),
    // Rank Math's robots tag is NOT used: the WordPress backend is deliberately hidden from search
    // engines, so Rank Math reports "noindex, nofollow" for every page. Indexing is decided here
    // (see NOINDEX_PATHS in seoForEntry).
    alternates: { canonical: canonical || `${SITE_URL}${path}` },
    openGraph: {
      title: one("og:title"),
      description: one("og:description"),
      url: one("og:url"),
      siteName: one("og:site_name") || SITE_NAME,
      locale: one("og:locale"),
      type: (one("og:type") as "article" | "website") || "website",
      images,
      ...(one("og:type") === "article"
        ? {
            publishedTime: one("article:published_time"),
            modifiedTime: one("article:modified_time"),
            section: one("article:section"),
            tags: meta["article:tag"],
          }
        : {}),
    },
    twitter: {
      card: (one("twitter:card") as "summary_large_image") || "summary_large_image",
      title: one("twitter:title"),
      description: one("twitter:description"),
      images: meta["twitter:image"],
      site: one("twitter:site"),
      creator: one("twitter:creator"),
    },
  };
  return { metadata, jsonLd };
}

/** SEO for a post/page: Rank Math if available, otherwise generated from the content. */
// Leftover WooCommerce / test pages in WordPress: keep them reachable but out of Google
const NOINDEX_PATHS = ["/cart/", "/cart-2/", "/checkout/", "/my-account/", "/shop/", "/elementor-11162/", "/interview2/"];

/**
 * Indexable pages. max-image-preview:large lets Google show big images (required for Google Discover);
 * max-snippet / max-video-preview -1 = no length limit. (Rank Math used to add these.)
 */
export const INDEX_ROBOTS = {
  index: true,
  follow: true,
  "max-image-preview": "large",
  "max-snippet": -1,
  "max-video-preview": -1,
} as const;

export async function seoForEntry(entry: Post): Promise<Seo> {
  const seo = await buildSeo(entry);
  seo.jsonLd = enrichJsonLd(seo.jsonLd, entry, `${SITE_URL}${entry.path}`);
  seo.metadata.robots = NOINDEX_PATHS.includes(entry.path) ? { index: false, follow: true } : INDEX_ROBOTS;
  if (!seo.metadata.description) seo.metadata.description = `${entry.title} – ${SITE_NAME}, India's renewable energy magazine.`;
  return seo;
}

async function buildSeo(entry: Post): Promise<Seo> {
  const head = await getRankMathHead(entry.path);
  if (head) return parseHead(head, entry.path);

  const description = truncate(entry.excerpt, 160);
  const url = `${SITE_URL}${entry.path}`;
  // no featured image -> share the site logo, so WhatsApp/Facebook/LinkedIn previews always have a picture
  const images = entry.image
    ? [{ url: entry.image.src, width: entry.image.width, height: entry.image.height, alt: entry.image.alt }]
    : [{ url: LOGO_URL, width: 175, height: 124, alt: SITE_NAME }];
  const metadata: Metadata = {
    title: entry.title,
    description,
    alternates: { canonical: url },
    openGraph:
      entry.type === "post"
        ? {
            type: "article",
            title: entry.title,
            description,
            url,
            siteName: SITE_NAME,
            images,
            publishedTime: entry.date + "Z",
            modifiedTime: entry.modified + "Z",
            section: entry.categories[0]?.name,
            authors: entry.author ? [entry.author.name] : undefined,
          }
        : { type: "website", title: entry.title, description, url, siteName: SITE_NAME, images },
    twitter: { card: "summary_large_image", title: entry.title, description, images: images.map((i) => i.url) },
  };

  const jsonLd =
    entry.type === "post"
      ? [
          JSON.stringify({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: entry.title,
            description,
            image: images.map((i) => i.url),
            datePublished: entry.date + "Z",
            dateModified: entry.modified + "Z",
            mainEntityOfPage: url,
            author: entry.author ? [{ "@type": "Person", name: entry.author.name }] : undefined,
            publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: LOGO_URL } },
          }),
        ]
      : [];
  return { metadata, jsonLd };
}

/** SEO for archive pages (category, tag, author, search). */
export function seoForArchive(opts: { title: string; description?: string; path: string; page?: number; noindex?: boolean }): Metadata {
  const pageSuffix = opts.page && opts.page > 1 ? ` - Page ${opts.page}` : "";
  const canonical = `${SITE_URL}${opts.path}${opts.page && opts.page > 1 ? `page/${opts.page}/` : ""}`;
  const description = opts.description || `Latest ${opts.title} news and updates on renewable energy in India from ${SITE_NAME}.`;
  return {
    title: `${opts.title}${pageSuffix}`,
    description,
    alternates: { canonical },
    robots: opts.noindex ? { index: false, follow: true } : INDEX_ROBOTS,
    openGraph: { type: "website", title: `${opts.title}${pageSuffix}`, description, url: canonical, siteName: SITE_NAME, images: [{ url: LOGO_URL }] },
  };
}

