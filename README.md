# Renewable Mirror: Next.js frontend + headless WordPress

```
 Visitors ──► www.renewablemirror.com  (Next.js, this project, e.g. on Vercel)
                     │  REST API + GraphQL (menus)
                     ▼
              cms.renewablemirror.com  (WordPress: editors, wp-admin, media, Rank Math)
```

Editors keep using WordPress exactly as today. Next.js reads the content through the WordPress REST API and serves the public site.

## What's included

| Feature | Where |
|---|---|
| Home page: hero, latest news, category blocks, sidebar | `src/app/page.tsx` |
| Posts, categories, pages, tags, authors on the **same URLs as WordPress** (`/post-slug/`, `/national-news/`, `/national-news/page/2/`, `/category/cover-story/`, `/tag/x/`, `/author/x/`) | `src/app/[...slug]/page.tsx` |
| Search (`/search/?q=`; old `/?s=` links redirect) | `src/app/search/page.tsx` |
| Main menu pulled from WordPress (Appearance → Menus → "main") via WPGraphQL | `src/lib/wp.ts` → `getMenu` |
| SEO: title, description, canonical, Open Graph, Twitter, NewsArticle JSON-LD; uses Rank Math's own tags when Headless support is on | `src/lib/seo.ts` |
| `sitemap.xml` (all posts, pages, categories) and `robots.txt` | `src/app/sitemap.ts`, `src/app/robots.ts` |
| Elementor pages (About, Advertise, Magazines, Contact…) rendered with Elementor's CSS | `src/components/ElementorStyles.tsx` |
| Contact Form 7 forms keep working (proxied to WordPress) | `src/app/api/cf7/[id]/route.ts` |
| Instant update when an editor publishes (webhook) + 5-minute auto-refresh fallback | `src/app/api/revalidate/route.ts`, `wordpress/renewablemirror-headless.php` |
| Old `/wp-content/...` image URLs and `/feed/` keep working (proxied to WordPress) | `next.config.ts` |

## Advertisements

Ads are still managed in WordPress, in the same places as before. The Next.js site picks up changes within about 10 minutes, or right away once the bridge plugin is installed.

| Ad spot on the site | Where to edit it in WordPress |
|---|---|
| Header banners (desktop) | Templates → Saved Templates → header template (id 2390) |
| Header banners (mobile) | Mobile header template (id 4936) |
| Sidebar banners (all article/category pages) | Appearance → Widgets → Custom HTML widget in the sidebar |
| Banner stack beside the top story + banner rows between home sections | Home page in Elementor (each Elementor container of banners = one group, order kept) |
| Home pop-up | Home page → HTML widget with id `rei-popup` (any element with "popup" in its id/class) |
| "Our Clients" logo strip | Home page → client logo carousel HTML widget |
| Google AdSense auto ads | Site Kit (publisher id is detected automatically; override with `NEXT_PUBLIC_ADSENSE_CLIENT`) |

A banner is any image in those places. On the home page it must have a link (external, or an internal page like `/contact-us/`); unlinked images such as photo galleries are ignored.

How it works: with the bridge plugin installed, Next.js reads `/wp-json/rm/v1/ads`. Until then it reads the same zones from the WordPress theme's pages. See `src/lib/ads.ts`.

## Gallery page

`/gallery/` has its own Next.js layout (`src/app/gallery/`), but the content still comes from **Pages → Gallery** in WordPress:
- every image on that page becomes a photo (the first one is shown large)
- every YouTube video on it (Elementor video widget, embed or link) becomes a video; titles come from YouTube automatically

To add or remove photos and videos, edit the Gallery page in Elementor as before. Changes appear within 10 minutes.

## Performance notes

- **Images** go through Jetpack's free image CDN (i0.wp.com) via a custom `next/image` loader (`src/lib/image-loader.ts`): resized + WebP, with no image processing on the Next.js server. If the CDN fails for an image, a tiny inline script loads the same file straight from WordPress (`data-fallback`).
- **Article HTML** is rendered on the server only; a small client component (`WpEnhancer`) adds forms and link handling.
- **AdSense** loads after the page has finished loading, and the home **pop-up** opens on the first scroll or tap, so neither delays the main content.
- **WordPress load:** at most 4 requests at once per server process, with retries, and gentle pre-rendering at build time (`experimental.staticGeneration*` in `next.config.ts`). The newest 30 articles and all categories are pre-built.

## Run locally

```bash
npm install
cp .env.example .env.local      # already done; edit values if needed
npm run dev                      # http://localhost:3000
```

Production check: `npm run build && npm start`.

## Environment variables

| Name | Example | Purpose |
|---|---|---|
| `WORDPRESS_URL` | `https://cms.renewablemirror.com` | Where WordPress lives |
| `NEXT_PUBLIC_SITE_URL` | `https://www.renewablemirror.com` | Public URL (canonical, sitemap, OG) |
| `WP_LEGACY_HOSTS` | `www.renewablemirror.com,renewablemirror.com` | Links in post content pointing at these hosts become internal links |
| `REVALIDATE_SECRET` | long random string | Shared with the WordPress plugin |
| `REVALIDATE_SECONDS` | `300` | Background refresh interval |

## Going live (step by step)

> Do steps 1–4 first; the current site stays online the whole time.

1. **Deploy Next.js to a staging URL.** Push this folder to GitHub, import it in Vercel (or any Node host with `npm run build && npm start`), and set the env vars with `WORDPRESS_URL=https://www.renewablemirror.com` for now. Check the `*.vercel.app` URL.

2. **Install the bridge plugin in WordPress.** Upload `wordpress/renewablemirror-headless.php` to `wp-content/mu-plugins/` (create the folder if missing). Add to `wp-config.php`:
   ```php
   define( 'RM_FRONTEND_URL', 'https://your-staging.vercel.app' );
   define( 'RM_REVALIDATE_SECRET', 'same value as REVALIDATE_SECRET' );
   ```
   Publish or update a post and confirm it appears on the staging site within seconds.

3. **Turn on Rank Math headless support (recommended).** Rank Math → General Settings → Others → enable **Headless CMS Support**. Next.js then uses the exact titles, descriptions and schema from Rank Math. Without it, the frontend generates good SEO tags itself.

4. **Move WordPress to a subdomain.** In Hostinger:
   - Add the subdomain `cms.renewablemirror.com` and point it at the same WordPress files (or clone the site there).
   - In WordPress → Settings → General, set *WordPress Address* and *Site Address* to `https://cms.renewablemirror.com`.
   - Run a search-replace (e.g. *Better Search Replace* plugin) of `https://www.renewablemirror.com` → `https://cms.renewablemirror.com` **only if** images stop loading; the frontend already rewrites old URLs, so this is optional.
   - Update `RM_FRONTEND_URL` to `https://www.renewablemirror.com` and add `define( 'RM_REDIRECT_FRONTEND', true );` so visitors who land on the CMS domain are sent to the public site (admin, API and media keep working).

5. **Point the main domain at Next.js.** In Vercel set `WORDPRESS_URL=https://cms.renewablemirror.com`, `NEXT_PUBLIC_SITE_URL=https://www.renewablemirror.com`, add the domain in Vercel, and change the DNS records Vercel shows you (`A`/`CNAME` for `www` and the root domain). Redeploy.

6. **After launch:** submit `https://www.renewablemirror.com/sitemap.xml` in Google Search Console, and re-add Google Analytics / AdSense (see below).

## Known gaps / next steps

- **Google Analytics** (Site Kit) is not added yet. Add the gtag script in `src/app/layout.tsx` with `next/script`.
- **Elementor pages** reuse Elementor's own CSS. Static layouts render the same as the live site, but widgets that depend on Elementor JavaScript (sliders, carousels, popups) are not interactive. Rebuild important pages natively in Next.js over time.
- **Shop / cart / checkout** pages (WooCommerce leftovers) are excluded from the sitemap. Remove them in WordPress if unused.
- **Comments** are not displayed.
- To change which category blocks show on the home page, edit `HOME_SECTIONS` in `src/lib/config.ts`.
