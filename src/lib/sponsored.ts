/**
 * Paid content (guest articles, sponsored articles):
 *  - external links get rel="sponsored" (Google requires it for paid links; avoids a site-wide penalty)
 *  - links to the sponsor get UTM tags (the sponsor sees our traffic in their analytics) and a
 *    data-sponsor attribute (our own click tracking, see components/Analytics.tsx)
 *  - a visible disclosure line
 *  - schema: the sponsor as `sponsor` + `mentions` of the article, and FAQPage from the FAQ section
 */
import { parse } from "node-html-parser";
import { SITE_URL } from "./config";
import { decodeEntities, stripTags } from "./html";
import type { Post, PostSummary } from "./wp";

/** Category slugs whose posts are paid content. */
export const SPONSORED_CATEGORIES = ["guest-article", "sponsored", "sponsored-article", "partner-content"];

export type Sponsor = { name: string; url: string; domains: string[]; sameAs?: string[] };

/** Brands with a paid content deal. A paid post is linked to the sponsor whose link it contains. */
export const SPONSORS: Sponsor[] = [
  {
    name: "Eastman",
    url: "https://eastmansolar.in/",
    domains: ["eastmansolar.in", "eastmanautopower.com", "eaplworld.com"],
  },
];

export const UTM = { utm_source: "renewablemirror", utm_medium: "article" };

export function isSponsoredPost(post: PostSummary): boolean {
  return post.categories.some((c) => SPONSORED_CATEGORIES.includes(c.slug));
}

const hostOf = (href: string) => {
  try {
    return new URL(href).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const matchesSponsor = (host: string, s: Sponsor) => s.domains.some((d) => host === d || host.endsWith("." + d));

/** The sponsor a paid post links to (null for unpaid posts or no known sponsor). */
export function sponsorOf(post: Post): Sponsor | null {
  if (!isSponsoredPost(post)) return null;
  const hrefs = Array.from(post.content.matchAll(/href=["']([^"']+)["']/g), (m) => m[1]);
  return SPONSORS.find((s) => hrefs.some((h) => matchesSponsor(hostOf(h), s))) || null;
}

const ownHost = hostOf(SITE_URL);

/**
 * Tags external links in a paid post: rel="sponsored noopener", UTM on sponsor links,
 * data-sponsor for click tracking. Unpaid posts are returned unchanged.
 */
export function tagSponsoredLinks(html: string, post: Post): string {
  if (!isSponsoredPost(post)) return html;
  const root = parse(html, { comment: true });
  for (const a of root.querySelectorAll("a[href]")) {
    const href = a.getAttribute("href") || "";
    if (!/^https?:\/\//i.test(href)) continue;
    const host = hostOf(href);
    if (!host || host === ownHost || host.endsWith("renewablemirror.com") || host.endsWith("tresubmedia.com")) continue;

    const rel = new Set((a.getAttribute("rel") || "").split(/\s+/).filter(Boolean));
    rel.add("sponsored").add("noopener");
    a.setAttribute("rel", [...rel].join(" "));

    const sponsor = SPONSORS.find((s) => matchesSponsor(host, s));
    if (sponsor) {
      try {
        const u = new URL(href);
        for (const [k, v] of Object.entries({ ...UTM, utm_campaign: post.slug })) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
        a.setAttribute("href", u.toString());
      } catch {
        /* keep the original link */
      }
      a.setAttribute("data-sponsor", sponsor.name);
    }
  }
  return root.toString();
}

/** Disclosure shown above a paid article. */
export function disclosureText(post: Post, sponsor: Sponsor | null): string | null {
  if (!isSponsoredPost(post)) return null;
  const guest = post.categories.some((c) => c.slug === "guest-article");
  if (guest) return sponsor ? `This is a guest article contributed by ${sponsor.name}.` : "This is a guest article.";
  return sponsor ? `This article is sponsored by ${sponsor.name}.` : "This is a sponsored article.";
}

/* ----------------------------------------------------------------------------
 * Schema
 * ------------------------------------------------------------------------- */

const ARTICLE_TYPES = ["Article", "NewsArticle", "BlogPosting", "AdvertiserContentArticle"];
type Node = Record<string, unknown>;

/**
 * FAQPage from the article's FAQ section: an h2 containing "FAQ" / "frequently asked questions",
 * followed by h3/h4 questions (ending in "?") and their answer paragraphs.
 */
export function faqSchema(html: string, url: string): Node | null {
  const root = parse(html);
  const blocks = root.querySelectorAll("h2, h3, h4, p");
  let inFaq = false;
  const qa: { q: string; a: string[] }[] = [];
  for (const el of blocks) {
    const tag = el.rawTagName.toLowerCase();
    const text = decodeEntities(el.text).replace(/\s+/g, " ").trim();
    if (tag === "h2") {
      inFaq = /faq|frequently asked/i.test(text);
      continue;
    }
    if (!inFaq || !text) continue;
    if ((tag === "h3" || tag === "h4") && text.endsWith("?")) qa.push({ q: text.replace(/^Q[-.\s]*\d+[.:)]?\s*/i, ""), a: [] });
    else if (qa.length && tag !== "h3" && tag !== "h4" && !/^\(by .*\)$/i.test(text)) qa[qa.length - 1].a.push(text);
  }
  const items = qa.filter((x) => x.a.length);
  if (items.length < 2) return null;
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    url,
    mainEntity: items.map((x) => ({
      "@type": "Question",
      name: x.q,
      acceptedAnswer: { "@type": "Answer", text: stripTags(x.a.join(" ")) },
    })),
  };
}

/**
 * Adds the sponsor (as `sponsor` + `mentions`) to the article node of each JSON-LD block,
 * and appends a FAQPage block when the article has an FAQ section.
 */
export function enrichJsonLd(blocks: string[], post: Post, url: string): string[] {
  const sponsor = sponsorOf(post);
  const org = sponsor ? { "@type": "Organization", name: sponsor.name, url: sponsor.url, ...(sponsor.sameAs ? { sameAs: sponsor.sameAs } : {}) } : null;

  const out = blocks.map((raw) => {
    if (!org) return raw;
    try {
      const data = JSON.parse(raw) as Node;
      const nodes = Array.isArray(data["@graph"]) ? (data["@graph"] as Node[]) : [data];
      for (const n of nodes) {
        const types = ([] as unknown[]).concat(n["@type"]);
        if (!types.some((t) => ARTICLE_TYPES.includes(String(t)))) continue;
        n.sponsor = org;
        n.mentions = [...([] as unknown[]).concat(n.mentions || []), org];
      }
      return JSON.stringify(data);
    } catch {
      return raw;
    }
  });

  const faq = faqSchema(post.content, url);
  if (faq) out.push(JSON.stringify({ "@context": "https://schema.org", ...faq }));
  return out;
}
