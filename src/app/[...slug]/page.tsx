import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import ElementorStyles from "@/components/ElementorStyles";
import Pagination from "@/components/Pagination";
import CopyLink from "@/components/CopyLink";
import { IconClock, IconFacebook, IconLinkedIn, IconWhatsApp, IconX } from "@/components/Icons";
import PostCard, { CategoryBadge, mainCategory } from "@/components/PostCard";
import ReadingProgress from "@/components/ReadingProgress";
import SectionTitle from "@/components/SectionTitle";
import Sidebar from "@/components/Sidebar";
import WpContent from "@/components/WpContent";
import { POSTS_PER_PAGE, SITE_URL } from "@/lib/config";
import { demoteH1, formatDate, rewriteHtml, stripTags, truncate } from "@/lib/html";
import { seoForArchive, seoForEntry } from "@/lib/seo";
import SponsoredView from "@/components/SponsoredView";
import { disclosureText, sponsorOf, tagSponsoredLinks } from "@/lib/sponsored";
import {
  getAuthorBySlug,
  getCategories,
  getCategoryBySlug,
  getPageBySlug,
  getPostBySlug,
  getPosts,
  getTagBySlug,
  type Post,
  type PostSummary,
  type Paged,
} from "@/lib/wp";

export const revalidate = 300;

// Pre-build the newest articles + all categories at deploy time; everything else is
// built on first visit and then cached (ISR) – no need to pre-build 2,700+ posts.
export async function generateStaticParams() {
  try {
    const [latest, cats] = await Promise.all([getPosts({ perPage: 30 }), getCategories()]);
    return [
      ...latest.items.map((p) => ({ slug: p.path.split("/").filter(Boolean) })),
      ...cats.filter((c) => (c.count || 0) > 0).map((c) => ({ slug: [c.slug] })),
    ];
  } catch {
    return [];
  }
}

type Params = { slug: string[] };
type Archive = { kind: "archive"; title: string; description?: string; label: string; base: string; page: number; posts: Paged<PostSummary> };
type Resolved = { kind: "entry"; entry: Post } | Archive;

function parsePage(rest: string[]): number | null {
  if (rest.length === 0) return 1;
  if (rest.length === 2 && rest[0] === "page" && /^\d+$/.test(rest[1])) return Number(rest[1]);
  return null;
}

async function archive(
  label: string,
  title: string,
  description: string | undefined,
  base: string,
  page: number,
  query: { categories?: number; tags?: number; author?: number },
): Promise<Archive> {
  const posts = await getPosts({ ...query, page, perPage: POSTS_PER_PAGE });
  if (page > 1 && posts.items.length === 0) notFound();
  return { kind: "archive", label, title, description: description ? stripTags(description) : undefined, base, page, posts };
}

const resolve = cache(async (segments: string[]): Promise<Resolved | null> => {
  const slug = segments.map((s) => decodeURIComponent(s).toLowerCase());
  const [first, second, ...rest] = slug;

  // /category/{slug}/, /tag/{slug}/, /author/{slug}/  (+ /page/N/)
  if ((first === "category" || first === "tag" || first === "author") && second) {
    const page = parsePage(rest);
    if (page === null) return null;
    if (first === "category") {
      const cat = await getCategoryBySlug(second);
      return cat ? archive("Category", cat.name, cat.description, `/category/${cat.slug}/`, page, { categories: cat.id }) : null;
    }
    if (first === "tag") {
      const tag = await getTagBySlug(second);
      return tag ? archive("Tag", tag.name, tag.description, `/tag/${tag.slug}/`, page, { tags: tag.id }) : null;
    }
    const author = await getAuthorBySlug(second);
    return author ? archive("Author", author.name, author.description, `/author/${author.slug}/`, page, { author: author.id }) : null;
  }

  // /{category}/page/N/
  const page = parsePage(slug.slice(1));
  if (page !== null) {
    // WordPress here has the category base removed, so /national-news/ is a category
    const cat = await getCategoryBySlug(first);
    if (cat) return archive("Category", cat.name, cat.description, `/${cat.slug}/`, page, { categories: cat.id });
    if (page > 1) return null;

    const post = await getPostBySlug(first);
    if (post) return { kind: "entry", entry: post };
  }

  // Pages (including nested pages: /parent/child/ -> last segment)
  const pageEntry = await getPageBySlug(slug[slug.length - 1]);
  if (pageEntry) return { kind: "entry", entry: pageEntry };
  return null;
});

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) return { title: "Page not found" };
  if (r.kind === "archive") return seoForArchive({ title: r.title, description: r.description, path: r.base, page: r.page });
  return (await seoForEntry(r.entry)).metadata;
}

export default async function CatchAll({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  // /x/page/1/ -> /x/
  if (slug.length >= 2 && slug.at(-2) === "page" && slug.at(-1) === "1") permanentRedirect(`/${slug.slice(0, -2).join("/")}/`);

  const r = await resolve(slug);
  if (!r) notFound();

  if (r.kind === "archive") return <ArchiveView a={r} />;
  if (r.entry.type === "page") return <PageView page={r.entry} />;
  return <PostView post={r.entry} />;
}

/* --------------------------------------------------------------------------- */

function ArchiveView({ a }: { a: Archive }) {
  return (
    <div className="container">
      <header className="archive-header">
        <span className="eyebrow">{a.label}</span>
        <h1>{a.title}</h1>
        {a.description && <p>{a.description}</p>}
      </header>
      <div className="layout">
        <div className="content-col">
          {a.posts.items.length === 0 ? (
            <p>No articles yet.</p>
          ) : (
            <div className="grid grid--3">
              {a.posts.items.map((p, i) => (
                <PostCard key={p.id} post={p} variant="card" priority={i === 0} />
              ))}
            </div>
          )}
          <Pagination base={a.base} page={a.page} totalPages={a.posts.totalPages} />
        </div>
        <Sidebar />
      </div>
    </div>
  );
}

async function PostView({ post }: { post: Post }) {
  const mainCat = mainCategory(post);
  const [{ jsonLd }, related] = await Promise.all([
    seoForEntry(post),
    mainCat ? getPosts({ categories: mainCat.id, perPage: 3, exclude: [post.id] }).catch(() => null) : null,
  ]);
  const url = `${SITE_URL}${post.path}`;
  const share = encodeURIComponent(url);
  const shareTitle = encodeURIComponent(post.title);
  const minutes = Math.max(1, Math.round(stripTags(post.content).split(" ").length / 200));
  const contentId = `post-${post.id}`;
  // only show a summary when the editor wrote a real excerpt (not the auto-generated first paragraph)
  const norm = (t: string) => t.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const showDek = !!post.excerpt && !norm(stripTags(post.content)).startsWith(norm(post.excerpt).slice(0, 80));
  const disclosure = disclosureText(post, sponsorOf(post));

  return (
    <div className="container">
      <ReadingProgress targetId={contentId} />
      <div className="layout">
        <article className="content-col single" id={contentId}>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            {mainCat && (
              <>
                <span aria-hidden>/</span>
                <Link href={`/${mainCat.slug}/`}>{mainCat.name}</Link>
              </>
            )}
          </nav>
          <CategoryBadge post={post} />
          <h1 className="single-title">{post.title}</h1>
          {showDek && <p className="single-dek">{truncate(post.excerpt, 220)}</p>}
          <div className="single-meta">
            {post.author && (
              <span className="byline">
                <span className="avatar" aria-hidden>{post.author.name.charAt(0)}</span>
                <span>
                  By <Link href={`/author/${post.author.slug}/`}>{post.author.name}</Link>
                </span>
              </span>
            )}
            <span className="meta">
              <time dateTime={post.date + "Z"}>{formatDate(post.date)}</time>
              <span className="dot">·</span>
              <IconClock size={14} /> {minutes} min read
              {post.modified.slice(0, 10) !== post.date.slice(0, 10) && (
                <>
                  <span className="dot">·</span>Updated {formatDate(post.modified)}
                </>
              )}
            </span>
          </div>

          {post.image && (
            <figure className="single-image">
              <Image
                src={post.image.src}
                alt={post.image.alt || post.title}
                width={post.image.width}
                height={post.image.height}
                sizes="(max-width: 1024px) 100vw, 820px"
                preload
                fetchPriority="high"
                loading="eager"
              />
              {post.image.alt && post.image.alt !== post.title && <figcaption>{post.image.alt}</figcaption>}
            </figure>
          )}

          {disclosure && (
            <SponsoredView
              sponsor={sponsorOf(post)?.name || "unknown"}
              kind={post.categories.some((c) => c.slug === "guest-article") ? "guest" : "sponsored"}
              title={post.title}
            />
          )}
          {disclosure && (
            <p className="sponsored-note" role="note">
              <strong>{post.categories.some((c) => c.slug === "guest-article") ? "Guest article" : "Sponsored"}:</strong> {disclosure}
            </p>
          )}

          <WpContent html={tagSponsoredLinks(demoteH1(rewriteHtml(post.content)), post)} className="entry-content" />

          {post.tags.length > 0 && (
            <div className="tags">
              {post.tags.map((t) => (
                <Link key={t.id} href={`/tag/${t.slug}/`}>#{t.name}</Link>
              ))}
            </div>
          )}

          <div className="share" aria-label="Share this article">
            <span className="share-label">Share</span>
            <a className="share-btn share-li" href={`https://www.linkedin.com/sharing/share-offsite/?url=${share}`} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn"><IconLinkedIn size={17} /></a>
            <a className="share-btn share-x" href={`https://twitter.com/intent/tweet?url=${share}&text=${shareTitle}`} target="_blank" rel="noopener noreferrer" aria-label="Share on X"><IconX size={16} /></a>
            <a className="share-btn share-fb" href={`https://www.facebook.com/sharer/sharer.php?u=${share}`} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook"><IconFacebook size={17} /></a>
            <a className="share-btn share-wa" href={`https://wa.me/?text=${shareTitle}%20${share}`} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp"><IconWhatsApp size={17} /></a>
            <CopyLink url={url} />
          </div>

          {post.author && (
            <div className="author-box">
              <span className="avatar avatar--lg" aria-hidden>{post.author.name.charAt(0)}</span>
              <div>
                <span className="eyebrow">Written by</span>
                <Link href={`/author/${post.author.slug}/`} className="author-name">{post.author.name}</Link>
                <p>{post.author.description || "Renewable Mirror's editorial desk covers India's renewable energy industry: policy, projects, companies and technology."}</p>
              </div>
            </div>
          )}

          {related && related.items.length > 0 && (
            <section className="related">
              <SectionTitle title={`More in ${mainCat?.name || "News"}`} href={mainCat ? `/${mainCat.slug}/` : undefined} />
              <div className="grid grid--3">
                {related.items.map((p) => (
                  <PostCard key={p.id} post={p} variant="card" />
                ))}
              </div>
            </section>
          )}
        </article>
        <Sidebar excludeId={post.id} />
      </div>
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: j }} />
      ))}
    </div>
  );
}

async function PageView({ page }: { page: Post }) {
  const { jsonLd } = await seoForEntry(page);
  const html = rewriteHtml(page.content);
  const isElementor = html.includes("data-elementor-id");

  return (
    <>
      {isElementor ? (
        <div className="elementor-page elementor-kit-3395">
          <ElementorStyles html={html} />
          <WpContent html={html} />
        </div>
      ) : (
        <div className="container narrow">
          <h1 className="single-title">{page.title}</h1>
          <WpContent html={html} className="entry-content" />
        </div>
      )}
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: j }} />
      ))}
    </>
  );
}
