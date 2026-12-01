import Link from "next/link";
import { getAds } from "@/lib/ads";
import { LOGO_URL, SITE_NAME } from "@/lib/config";
import { getMenu, getPosts, type MenuItem } from "@/lib/wp";
import { AdBanner } from "./Ads";
import { IconSearch, SocialLinks } from "./Icons";
import MobileNavToggle from "./MobileNavToggle";

const FALLBACK_MENU: MenuItem[] = [
  { label: "HOME", path: "/", children: [] },
  { label: "MAGAZINES", path: "/magazines/", children: [] },
  {
    label: "NEWS",
    path: "#",
    children: [
      ["All News", "all-news"],
      ["National News", "national-news"],
      ["International News", "international-news"],
      ["Energy Storage", "energy-storage"],
      ["Solar PV", "solar-pv"],
      ["Business", "business"],
      ["Wind Power", "wind-power"],
    ].map(([label, slug]) => ({ label, path: `/${slug}/`, children: [] })),
  },
  { label: "INTERVIEW", path: "/interviews/", children: [] },
  { label: "COVER STORY", path: "/category/cover-story/", children: [] },
  { label: "ADVERTISE", path: "/advertise/", children: [] },
];

// Declarative WebMCP: lets in-browser AI agents use the search form as a tool
const SEARCH_TOOL: Record<string, string> = {
  toolname: "search_site",
  tooldescription: "Search Renewable Mirror news articles about renewable energy in India and open the results page.",
};
const SEARCH_PARAM: Record<string, string> = { toolparamdescription: "Search keywords, e.g. 'solar tender Gujarat'" };

function NavLink({ item }: { item: MenuItem }) {
  if (item.path === "#" || !item.path) return <span className="nav-link">{item.label}</span>;
  return (
    <Link className="nav-link" href={item.path}>
      {item.label}
    </Link>
  );
}

export default async function Header() {
  const [menuData, ads, trending] = await Promise.all([
    getMenu("main"),
    getAds(),
    getPosts({ perPage: 6 }).catch(() => ({ items: [] })),
  ]);
  const menu = menuData || FALLBACK_MENU;
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  return (
    <header className="site-header">
      <div className="topbar">
        <div className="container topbar-inner">
          <span className="topbar-date">{today}</span>
          {trending.items.length > 0 && (
            <div className="ticker" aria-label="Latest headlines">
              <span className="ticker-label">Latest</span>
              <div className="ticker-viewport">
                <ul className="ticker-track">
                  {[...trending.items, ...trending.items].map((p, i) => (
                    <li key={i} aria-hidden={i >= trending.items.length || undefined}>
                      <Link href={p.path} tabIndex={i >= trending.items.length ? -1 : undefined}>
                        {p.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <SocialLinks size={15} className="social topbar-social" />
        </div>
      </div>

      <div className="container brand-row">
        <Link href="/" className="logo" aria-label={`${SITE_NAME} home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_URL} alt={SITE_NAME} width={175} height={124} fetchPriority="high" />
        </Link>
        {ads.header.length > 0 && (
          <div className="header-ads">
            {ads.header.map((ad, i) => (
              <AdBanner key={ad.image + i} ad={ad} eager maxWidth={540} />
            ))}
          </div>
        )}
      </div>
      {ads.headerMobile.length > 0 && (
        <div className="container header-ads-mobile">
          {ads.headerMobile.map((ad, i) => (
            <AdBanner key={ad.image + i} ad={ad} maxWidth={500} />
          ))}
        </div>
      )}

      <nav className="main-nav" aria-label="Main">
        <div className="container main-nav-inner">
          <MobileNavToggle />
          <div className="nav-drawer" id="nav-drawer">
            <ul className="nav-list">
              {menu.map((item, i) =>
                item.children.length ? (
                  <li key={i} className="has-children">
                    {/* <details> toggles the accordion on mobile; desktop opens the sub-menu on hover (CSS) */}
                    <details>
                      <summary className="nav-link">{item.label}</summary>
                    </details>
                    <ul className="sub-menu">
                      {item.children.map((c, j) => (
                        <li key={j}>
                          <NavLink item={c} />
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={i}>
                    <NavLink item={item} />
                  </li>
                ),
              )}
            </ul>
            <SocialLinks size={18} className="social drawer-social" />
          </div>
          <form action="/search/" className="header-search" role="search" {...SEARCH_TOOL}>
            <input type="search" name="q" placeholder="Search news…" aria-label="Search news" {...SEARCH_PARAM} />
            <button type="submit" aria-label="Search">
              <IconSearch size={17} />
            </button>
          </form>
        </div>
      </nav>
    </header>
  );
}
