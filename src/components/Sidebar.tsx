import Link from "next/link";
import { getAds } from "@/lib/ads";
import { getCategories, getPosts } from "@/lib/wp";
import { AdList } from "./Ads";
import PostCard from "./PostCard";
import SectionTitle from "./SectionTitle";

/**
 * Right-hand column: ads from WordPress widgets, a post list, and categories.
 * `category` swaps "Latest News" for a category (e.g. Cover Story on the home page).
 * `showAds={false}` hides the widget banners (the home page has its own ad layout).
 */
export default async function Sidebar({
  excludeId,
  category,
  showAds = true,
}: {
  excludeId?: number;
  category?: string;
  showAds?: boolean;
}) {
  const [cats, ads] = await Promise.all([getCategories().catch(() => []), getAds()]);
  const featured = category ? cats.find((c) => c.slug === category && (c.count || 0) > 0) : undefined;
  const list = await getPosts({ perPage: 5, categories: featured?.id, exclude: excludeId ? [excludeId] : undefined }).catch(() => ({
    items: [],
  }));
  const topCats = cats
    .filter((c) => (c.count || 0) > 0 && !["uncategorized", "most-imp-section", "featured-post", "all-news"].includes(c.slug))
    .sort((a, b) => (b.count || 0) - (a.count || 0))
    .slice(0, 14);

  return (
    <aside className="sidebar">
      {showAds && <AdList ads={ads.sidebar} className="sidebar-ads" />}
      <section className="widget">
        <SectionTitle title={featured ? featured.name : "Latest News"} href={featured ? `/${featured.slug}/` : "/all-news/"} as="h3" />
        <ol className="numbered">
          {list.items.map((p) => (
            <li key={p.id}>
              <PostCard post={p} variant="compact" />
            </li>
          ))}
        </ol>
      </section>
      <section className="widget">
        <SectionTitle title="Topics" as="h3" />
        <ul className="topic-cloud">
          {topCats.map((c) => (
            <li key={c.id}>
              <Link href={`/${c.slug}/`}>
                {c.name} <span>{c.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
