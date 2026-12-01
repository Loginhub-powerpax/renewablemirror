import { parse, type HTMLElement } from "node-html-parser";
import { cache } from "react";
import { LEGACY_HOSTS, WP_URL } from "./config";
import { decodeEntities, normalizeAssetUrl } from "./html";
import { originUrl } from "./image-loader";

/**
 * Advertisements are managed in WordPress, exactly as before:
 *  - header banners      -> Elementor header template      (Templates → Saved Templates, id 2390)
 *  - mobile header       -> Elementor mobile header template (id 4936)
 *  - sidebar banners     -> Appearance → Widgets (Custom HTML widget in the sidebar)
 *  - home page banners,
 *    popup, client logos -> the Elementor home page
 *
 * Source 1 (preferred): /wp-json/rm/v1/ads from the bridge plugin (wordpress/renewablemirror-headless.php)
 * Source 2 (fallback):  the same zones read from the WordPress theme's rendered pages
 */

export type Ad = { image: string; fallback: string; link: string | null; alt: string; width?: number; height?: number };
export type Ads = {
  header: Ad[];
  headerMobile: Ad[];
  sidebar: Ad[];
  /** Banner groups from the WordPress home page, in page order. Group 0 sits next to the top story. */
  homeGroups: Ad[][];
  popup: Ad | null;
  clients: Ad[];
  adsenseClient: string | null;
};

type Zones = { header?: string; header_mobile?: string; sidebar?: string; home?: string; adsense_client?: string };

const EMPTY: Ads = { header: [], headerMobile: [], sidebar: [], homeGroups: [], popup: null, clients: [], adsenseClient: null };
const UA = { "User-Agent": "RenewableMirror-NextFrontend/1.0" };
const REVALIDATE_ADS = 600;

/* ---------------------------------------------------------------------------
 * Extraction helpers
 * ------------------------------------------------------------------------ */

function imgSrc(img: HTMLElement): string | null {
  const src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-lazy-src") || "";
  if (!src || src.startsWith("data:")) return null;
  return normalizeAssetUrl(decodeEntities(src));
}

/** Size from attributes, or from Jetpack CDN "?fit=1024,159" / "?resize=" params. */
function imgSize(img: HTMLElement, src: string) {
  const w = Number(img.getAttribute("width")) || undefined;
  const h = Number(img.getAttribute("height")) || undefined;
  if (w && h) return { width: w, height: h };
  const m = decodeURIComponent(src).match(/[?&](?:fit|resize)=(\d+),(\d+)/);
  return m ? { width: Number(m[1]), height: Number(m[2]) } : {};
}

/** Ad click target: external URL, internal path (e.g. /contact-us/), or null when not clickable. undefined = not an ad. */
function adLink(href: string | undefined): string | null | undefined {
  if (!href || href === "#" || href.startsWith("javascript")) return null;
  try {
    const u = new URL(decodeEntities(href), WP_URL);
    if (/\.(jpe?g|png|gif|webp|pdf)$/i.test(u.pathname)) return undefined; // links to files (magazine covers)
    if (LEGACY_HOSTS.includes(u.hostname)) return u.pathname + u.search; // own pages (Contact us, Advertise…)
    return u.toString();
  } catch {
    return null;
  }
}

function isLogo(src: string) {
  // site logos inside header templates, e.g. logo-home-2.png, RM-Logo-large-White.png
  const file = src.replace(/[?#].*$/, "").split("/").pop() || "";
  return /(^|[-_])logo([-_.]|$)/i.test(file) && /^(rm|logo)/i.test(file);
}

function toAd(img: HTMLElement): Ad | null {
  const src = imgSrc(img);
  if (!src || isLogo(src)) return null;
  const a = img.closest("a");
  const link = a ? adLink(a.getAttribute("href")) : null;
  if (link === undefined) return null;
  return { image: src, fallback: originUrl(src), link, alt: decodeEntities(img.getAttribute("alt") || "Advertisement"), ...imgSize(img, src) };
}

/** Every banner image in a zone (header template / widgets). Order kept; repeated banners are kept too. */
function extractBanners(html: string | undefined): Ad[] {
  if (!html) return [];
  return parse(html)
    .querySelectorAll("img")
    .map(toAd)
    .filter((a): a is Ad => a !== null);
}

// Elementor widgets that hold ads (post grids, headings, etc. are ignored)
const AD_WIDGETS = ".elementor-widget-image, .elementor-widget-html, .elementor-widget-image-box, .elementor-widget-image-carousel";

// Widget types used for sidebar banners (Recent Posts etc. are ignored)
const SIDEBAR_AD_WIDGETS = ".widget_custom_html, .widget_media_image, .widget_text, .widget_block, .widget_media_gallery";

function splitHome(html: string | undefined) {
  if (!html) return { homeGroups: [] as Ad[][], popup: null as Ad | null, clients: [] as Ad[] };
  const doc = parse(html);

  // popup (Elementor HTML widget with id/class "...popup...")
  let popup: Ad | null = null;
  for (const el of doc.querySelectorAll('[id*="popup"], [class*="popup"]')) {
    const img = el.querySelector("img");
    const found = img ? toAd(img) : null;
    if (found) {
      popup = found;
      el.remove();
      break;
    }
  }

  // "Our Clients" logo carousel
  const clients: Ad[] = [];
  const seen = new Set<string>();
  for (const img of doc.querySelectorAll(".logo-item img, .client-section img, .logo-carousel img")) {
    const src = imgSrc(img);
    const key = src?.replace(/\?.*$/, "");
    if (!src || !key || seen.has(key)) continue;
    seen.add(key);
    clients.push({ image: src, fallback: originUrl(src), link: null, alt: decodeEntities(img.getAttribute("alt") || "") });
  }
  doc.querySelectorAll(".client-section, .logo-carousel-wrapper").forEach((el) => el.remove());

  // Banners grouped by the Elementor container they sit in, so the layout matches WordPress
  const groups = new Map<HTMLElement | null, Ad[]>();
  for (const widget of doc.querySelectorAll(AD_WIDGETS)) {
    if (widget.closest("[class*='foxiz'], [data-widget_type^='foxiz']")) continue;
    // On the home page a banner always has a click target; photo galleries and video thumbnails don't
    const ads = widget
      .querySelectorAll("img")
      .map(toAd)
      .filter((a): a is Ad => a !== null && a.link !== null && !/youtube\.com|ytimg\.com/.test(a.image));
    if (!ads.length) continue;
    const container = widget.closest(".e-con, .elementor-section, .elementor-column");
    if (!groups.has(container)) groups.set(container, []);
    groups.get(container)!.push(...ads);
  }
  return { homeGroups: Array.from(groups.values()), popup, clients };
}

function build(z: Zones): Ads {
  return {
    header: extractBanners(z.header),
    headerMobile: extractBanners(z.header_mobile),
    sidebar: z.sidebar
      ? parse(z.sidebar)
          .querySelectorAll(SIDEBAR_AD_WIDGETS)
          .flatMap((w) => w.querySelectorAll("img").map(toAd))
          .filter((a): a is Ad => a !== null)
      : [],
    ...splitHome(z.home),
    adsenseClient: z.adsense_client || null,
  };
}

/* ---------------------------------------------------------------------------
 * Sources
 * ------------------------------------------------------------------------ */

async function fromPlugin(): Promise<Zones | null> {
  try {
    const res = await fetch(`${WP_URL}/wp-json/rm/v1/ads`, { headers: UA, next: { revalidate: REVALIDATE_ADS, tags: ["wp", "ads"] } });
    if (!res.ok) return null;
    const json = await res.json();
    return json && typeof json === "object" && "header" in json ? (json as Zones) : null;
  } catch {
    return null;
  }
}

async function fetchHtml(url: string) {
  const res = await fetch(url, { headers: { ...UA, Accept: "text/html" }, next: { revalidate: REVALIDATE_ADS, tags: ["wp", "ads"] } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

/** Fallback: read the same zones from the WordPress theme's own HTML. */
async function fromThemeHtml(): Promise<Zones | null> {
  try {
    const latest = await fetch(`${WP_URL}/wp-json/wp/v2/posts?per_page=1&_fields=link`, { headers: UA, next: { revalidate: 3600, tags: ["wp"] } })
      .then((r) => r.json())
      .catch(() => []);
    const [homeHtml, postHtml] = await Promise.all([
      // ?rm_ads=1 bypasses the host CDN cache (it can hold stale copies of the home page)
      fetchHtml(`${WP_URL}/?rm_ads=1`),
      latest?.[0]?.link ? fetchHtml(latest[0].link + "?rm_ads=1").catch(() => "") : Promise.resolve(""),
    ]);
    const home = parse(homeHtml);
    const post = postHtml ? parse(postHtml) : null;

    const headerEl = home.querySelector(".header-template-inner [data-elementor-id]") || home.querySelector('[data-elementor-id="2390"]');
    const mobileEl = home.querySelector(".header-mobile-wrap [data-elementor-id]") || home.querySelector('[data-elementor-id="4936"]');
    const homeEl = home.querySelector('[data-elementor-type="wp-page"]');
    const sidebarEls = post ? post.querySelectorAll(".sidebar-wrap .widget, .sidebar-inner .widget") : [];
    const adsense = homeHtml.match(/adsbygoogle\.js\?client=(ca-pub-\d+)/)?.[1];

    return {
      header: headerEl?.outerHTML,
      header_mobile: mobileEl?.outerHTML,
      home: homeEl?.outerHTML,
      sidebar: sidebarEls.map((e) => e.outerHTML).join(""),
      adsense_client: adsense,
    };
  } catch {
    return null;
  }
}

export const getAds = cache(async (): Promise<Ads> => {
  const zones = (await fromPlugin()) || (await fromThemeHtml());
  const ads = zones ? build(zones) : { ...EMPTY };
  // AdSense publisher id: from WordPress, or override with env
  ads.adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? ads.adsenseClient;
  return ads;
});
