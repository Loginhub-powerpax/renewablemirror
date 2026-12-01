import AdPopup from "@/components/AdPopup";
import { AdBanner, ClientLogos } from "@/components/Ads";
import PostCard from "@/components/PostCard";
import SectionTitle from "@/components/SectionTitle";
import Sidebar from "@/components/Sidebar";
import { getAds, type Ad } from "@/lib/ads";
import { HOME_SECTIONS, LOGO_URL, SITE_URL } from "@/lib/config";
import { getCategories, getPosts, type PostSummary, type Term } from "@/lib/wp";

export const revalidate = 300;

export const metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/", images: [{ url: LOGO_URL }] },
};

async function section(cat: Term | undefined, perPage = 4) {
  if (!cat) return null;
  const { items } = await getPosts({ categories: cat.id, perPage }).catch(() => ({ items: [] as PostSummary[] }));
  return items.length ? { cat, items } : null;
}

/** A group of banners laid out like the Elementor grid on the WordPress home page. */
function AdGroup({ ads, variant }: { ads: Ad[]; variant: "hero" | "inline" }) {
  return (
    <div className={`ad-group ad-group--${variant}`}>
      {ads.map((ad, i) => (
        <AdBanner key={ad.image + i} ad={ad} eager={variant === "hero"} />
      ))}
    </div>
  );
}

function CategoryBlock({ s }: { s: { cat: Term; items: PostSummary[] } }) {
  return (
    <section className="cat-block">
      <SectionTitle title={s.cat.name} href={`/${s.cat.slug}/`} />
      <PostCard post={s.items[0]} variant="card" />
      <div className="cat-block-list">
        {s.items.slice(1).map((p) => (
          <PostCard key={p.id} post={p} variant="compact" />
        ))}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [cats, ads] = await Promise.all([getCategories(), getAds()]);
  const bySlug = (slug: string) => cats.find((c) => c.slug === slug);
  const [latest, interviews, ...sectionResults] = await Promise.all([
    getPosts({ perPage: 11 }),
    section(bySlug("interview"), 4),
    ...HOME_SECTIONS.filter((s) => s !== "interview").map((slug) => section(bySlug(slug))),
  ]);
  const sections = sectionResults.filter((s) => s !== null);

  // Ad groups from the WordPress home page: first beside the top story, the rest between category rows
  const [heroAds, ...otherGroups] = ads.homeGroups;
  const [lead, ...rest] = latest.items;
  const topRow = rest.slice(0, 4);
  const moreLatest = rest.slice(4);

  // category blocks in rows of 2, an ad group after every row
  const rows: (typeof sections)[] = [];
  for (let i = 0; i < sections.length; i += 2) rows.push(sections.slice(i, i + 2));

  return (
    <>
      <div className="container">
        <h1 className="sr-only">Renewable Mirror – Renewable Energy News &amp; Insights India</h1>

        {lead && (
          <section className={`hero ${heroAds?.length ? "hero--ads" : ""}`}>
            <PostCard post={lead} variant="overlay" priority />
            {heroAds?.length ? (
              <AdGroup ads={heroAds} variant="hero" />
            ) : (
              <div className="hero-side">
                {topRow.map((p) => (
                  <PostCard key={p.id} post={p} variant="card" />
                ))}
              </div>
            )}
          </section>
        )}

        {heroAds?.length ? (
          <section className="top-row" aria-label="Top stories">
            {topRow.map((p) => (
              <PostCard key={p.id} post={p} variant="card" />
            ))}
          </section>
        ) : null}

        <div className="layout">
          <div className="content-col">
            <SectionTitle title="Latest News" href="/all-news/" />
            <div className="stack">
              {moreLatest.map((p) => (
                <PostCard key={p.id} post={p} variant="list" />
              ))}
            </div>
          </div>
          <Sidebar category="cover-story" showAds={false} />
        </div>
      </div>

      {interviews && (
        <section className="band band--dark" aria-label="Interviews">
          <div className="container">
            <SectionTitle title="Interviews" href="/interviews/" />
            <div className="band-grid">
              {interviews.items.map((p) => (
                <PostCard key={p.id} post={p} variant="card" />
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="container">
        {rows.map((row, i) => (
          <div key={i}>
            <div className="cat-row">
              {row.map((s) => (
                <CategoryBlock key={s.cat.id} s={s} />
              ))}
            </div>
            {otherGroups[i] && <AdGroup ads={otherGroups[i]} variant="inline" />}
          </div>
        ))}
        {otherGroups.slice(rows.length).map((g, i) => (
          <AdGroup key={i} ads={g} variant="inline" />
        ))}

        <ClientLogos clients={ads.clients} />
      </div>

      {ads.popup && <AdPopup ad={ads.popup} />}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Renewable Mirror",
            url: SITE_URL,
            potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search/?q={search_term_string}`, "query-input": "required name=search_term_string" },
          }),
        }}
      />
    </>
  );
}
