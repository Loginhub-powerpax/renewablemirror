import { cache } from "react";
import { REVALIDATE, WP_URL } from "./config";
import { toOrigin } from "./image-loader";
import { decodeEntities, normalizeAssetUrl, stripTags, toPath } from "./html";

/* ----------------------------------------------------------------------------
 * Types
 * ------------------------------------------------------------------------- */

export type Term = { id: number; name: string; slug: string; count?: number; description?: string; parent?: number };
export type Author = { id: number; name: string; slug: string; description?: string; avatar?: string };
export type WPImage = { src: string; alt: string; width: number; height: number };

export type PostSummary = {
  id: number;
  slug: string;
  path: string;
  title: string;
  excerpt: string;
  date: string; // GMT ISO
  modified: string; // GMT ISO
  image: WPImage | null;
  author: Author | null;
  categories: Term[];
  tags: Term[];
};

export type Post = PostSummary & { content: string; type: "post" | "page"; template?: string };

export type Paged<T> = { items: T[]; total: number; totalPages: number };

/* ----------------------------------------------------------------------------
 * Low-level fetch
 * ------------------------------------------------------------------------- */

const API = `${WP_URL}/wp-json`;
const HEADERS = { Accept: "application/json", "User-Agent": "RenewableMirror-NextFrontend/1.0" };

export class WPError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

// Shared hosting struggles with bursts: allow at most 4 WordPress requests at once per server process.
const MAX_CONCURRENT = 4;
let active = 0;
const queue: (() => void)[] = [];
async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((r) => queue.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    queue.shift()?.();
  }
}

async function wpFetch<T>(path: string, opts: { revalidate?: number; tags?: string[] } = {}) {
  const url = path.startsWith("http") ? path : `${API}${path}`;
  const init = { headers: HEADERS, next: { revalidate: opts.revalidate ?? REVALIDATE, tags: ["wp", ...(opts.tags || [])] } };
  let res = await limited(() => fetch(url, init));
  // shared hosting occasionally returns 5xx/429 under load – retry with backoff
  for (let attempt = 1; attempt <= 3 && (res.status >= 500 || res.status === 429); attempt++) {
    await new Promise((r) => setTimeout(r, 1000 * attempt));
    res = await limited(() => fetch(url, init));
  }
  // WordPress returns 400 for a page number past the end
  if (res.status === 400 && /[?&]page=\d+/.test(url)) return { data: [] as unknown as T, total: 0, totalPages: 0 };
  if (!res.ok) throw new WPError(`WordPress ${res.status} for ${url}`, res.status);
  const data = (await res.json()) as T;
  return {
    data,
    total: Number(res.headers.get("x-wp-total") || 0),
    totalPages: Number(res.headers.get("x-wp-totalpages") || 0),
  };
}

function qs(params: Record<string, string | number | undefined | null>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  return s.toString();
}

/* ----------------------------------------------------------------------------
 * Normalisation
 * ------------------------------------------------------------------------- */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const EMBED = "author,wp:featuredmedia,wp:term";
const SUMMARY_FIELDS =
  "id,slug,link,date_gmt,modified_gmt,title,excerpt,author,featured_media,categories,tags,_links,_embedded";

function pickImage(media: Raw, prefer: string[] = ["large", "medium_large", "full"]): WPImage | null {
  if (!media || media.code || !media.source_url) return null;
  const sizes = media.media_details?.sizes || {};
  for (const name of prefer) {
    const s = sizes[name];
    if (s?.source_url) return { src: toOrigin(normalizeAssetUrl(s.source_url)), width: s.width, height: s.height, alt: media.alt_text || "" };
  }
  return {
    src: toOrigin(normalizeAssetUrl(media.source_url)),
    width: media.media_details?.width || 1200,
    height: media.media_details?.height || 675,
    alt: media.alt_text || "",
  };
}

function normalize(p: Raw): Post {
  const emb = p._embedded || {};
  const terms: Raw[] = (emb["wp:term"] || []).flat();
  const a = emb.author?.[0];
  return {
    id: p.id,
    slug: p.slug,
    path: toPath(p.link || `/${p.slug}/`),
    type: p.type === "page" ? "page" : "post",
    template: p.template,
    title: decodeEntities(p.title?.rendered || ""),
    excerpt: stripTags(p.excerpt?.rendered || ""),
    content: p.content?.rendered || "",
    date: p.date_gmt,
    modified: p.modified_gmt,
    image: pickImage(emb["wp:featuredmedia"]?.[0]),
    author: a && !a.code ? { id: a.id, name: a.name, slug: a.slug, description: a.description, avatar: a.avatar_urls?.["96"] } : null,
    categories: terms
      .filter((t) => t.taxonomy === "category")
      .map((t) => ({ id: t.id, name: decodeEntities(t.name), slug: t.slug })),
    tags: terms.filter((t) => t.taxonomy === "post_tag").map((t) => ({ id: t.id, name: decodeEntities(t.name), slug: t.slug })),
  };
}

/* ----------------------------------------------------------------------------
 * Posts
 * ------------------------------------------------------------------------- */

export type PostQuery = {
  page?: number;
  perPage?: number;
  categories?: number;
  tags?: number;
  author?: number;
  search?: string;
  exclude?: number[];
};

export async function getPosts(q: PostQuery = {}): Promise<Paged<PostSummary>> {
  const query = qs({
    page: q.page || 1,
    per_page: q.perPage || 10,
    categories: q.categories,
    tags: q.tags,
    author: q.author,
    search: q.search,
    exclude: q.exclude?.join(","),
    _embed: EMBED,
    _fields: SUMMARY_FIELDS,
  });
  const { data, total, totalPages } = await wpFetch<Raw[]>(`/wp/v2/posts?${query}`, { tags: ["posts"] });
  return { items: data.map(normalize), total, totalPages };
}

export const getPostBySlug = cache(async (slug: string): Promise<Post | null> => {
  const { data } = await wpFetch<Raw[]>(`/wp/v2/posts?${qs({ slug, _embed: EMBED })}`, { tags: ["posts", `post-${slug}`] });
  return data[0] ? normalize(data[0]) : null;
});

export const getPageBySlug = cache(async (slug: string): Promise<Post | null> => {
  const { data } = await wpFetch<Raw[]>(`/wp/v2/pages?${qs({ slug, _embed: EMBED })}`, { tags: ["pages", `page-${slug}`] });
  return data[0] ? normalize(data[0]) : null;
});

/** Used by the sitemap: lightweight list of every post. */
export async function getAllPostRefs(): Promise<{ path: string; modified: string }[]> {
  const fields = "link,modified_gmt";
  const first = await wpFetch<Raw[]>(`/wp/v2/posts?${qs({ per_page: 100, page: 1, _fields: fields })}`, { revalidate: 3600 });
  // fetch remaining pages 3 at a time so we don't overload the WordPress server
  const results = [first];
  for (let page = 2; page <= first.totalPages; page += 3) {
    const batch = [page, page + 1, page + 2].filter((p) => p <= first.totalPages);
    results.push(
      ...(await Promise.all(
        batch.map((p) => wpFetch<Raw[]>(`/wp/v2/posts?${qs({ per_page: 100, page: p, _fields: fields })}`, { revalidate: 3600 })),
      )),
    );
  }
  return results.flatMap((r) => r.data).map((p) => ({ path: toPath(p.link), modified: p.modified_gmt }));
}

export async function getAllPageRefs(): Promise<{ path: string; modified: string }[]> {
  const { data } = await wpFetch<Raw[]>(`/wp/v2/pages?${qs({ per_page: 100, _fields: "link,modified_gmt" })}`, { revalidate: 3600 });
  return data.map((p) => ({ path: toPath(p.link), modified: p.modified_gmt }));
}

/* ----------------------------------------------------------------------------
 * Taxonomies & authors
 * ------------------------------------------------------------------------- */

export const getCategories = cache(async (): Promise<Term[]> => {
  const { data } = await wpFetch<Raw[]>(`/wp/v2/categories?${qs({ per_page: 100, _fields: "id,name,slug,count,description,parent" })}`, {
    tags: ["categories"],
    revalidate: 3600,
  });
  return data.map((t) => ({ ...t, name: decodeEntities(t.name) }));
});

export async function getCategoryBySlug(slug: string): Promise<Term | null> {
  return (await getCategories()).find((c) => c.slug === slug) || null;
}

export const getTagBySlug = cache(async (slug: string): Promise<Term | null> => {
  const { data } = await wpFetch<Raw[]>(`/wp/v2/tags?${qs({ slug, _fields: "id,name,slug,count,description" })}`, { tags: ["tags"] });
  return data[0] ? { ...data[0], name: decodeEntities(data[0].name) } : null;
});

const toAuthor = (a: Raw): Author => ({ id: a.id, name: decodeEntities(a.name), slug: a.slug, description: a.description, avatar: a.avatar_urls?.["96"] });

/**
 * Hostinger's firewall blocks user listing (/users?slug=…) to stop username harvesting,
 * so authors are found from the author data embedded in posts, or by numeric id (both allowed).
 */
const getAuthorMap = cache(async (): Promise<Map<string, Author>> => {
  const map = new Map<string, Author>();
  for (const page of [1, 2, 3]) {
    try {
      const { data, totalPages } = await wpFetch<Raw[]>(`/wp/v2/posts?${qs({ per_page: 100, page, _embed: "author", _fields: "_links,_embedded" })}`, {
        tags: ["users"],
        revalidate: 86400,
      });
      for (const p of data) {
        const a = p._embedded?.author?.[0];
        if (a?.slug && !map.has(a.slug)) map.set(a.slug, toAuthor(a));
      }
      if (page >= totalPages) break;
    } catch {
      break;
    }
  }
  // authors of older posts: try the first user ids directly
  for (let id = 1; id <= 12; id++) {
    if ([...map.values()].some((a) => a.id === id)) continue;
    try {
      const { data } = await wpFetch<Raw>(`/wp/v2/users/${id}`, { tags: ["users"], revalidate: 86400 });
      if (data?.slug && !map.has(data.slug)) map.set(data.slug, toAuthor(data));
    } catch {
      /* no such user / not public */
    }
  }
  return map;
});

export const getAuthorBySlug = cache(async (slug: string): Promise<Author | null> => {
  try {
    const { data } = await wpFetch<Raw[]>(`/wp/v2/users?${qs({ slug })}`, { tags: ["users"] });
    if (Array.isArray(data) && data[0]) return toAuthor(data[0]);
  } catch {
    /* blocked by the host firewall – use the fallback below */
  }
  return (await getAuthorMap()).get(slug) || null;
});

/* ----------------------------------------------------------------------------
 * Menus (WPGraphQL) – falls back to a static menu if GraphQL is unavailable
 * ------------------------------------------------------------------------- */

export type MenuItem = { label: string; path: string; children: MenuItem[] };

export const getMenu = cache(async (name = "main"): Promise<MenuItem[] | null> => {
  try {
    const res = await fetch(`${WP_URL}/graphql`, {
      method: "POST",
      headers: { ...HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `query Menu($name: ID!) { menu(id: $name, idType: NAME) { menuItems(first: 200) { nodes { id label url parentId } } } }`,
        variables: { name },
      }),
      next: { revalidate: 3600, tags: ["wp", "menus"] },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const nodes: { id: string; label: string; url: string; parentId: string | null }[] = json?.data?.menu?.menuItems?.nodes;
    if (!nodes?.length) return null;
    const byId = new Map<string, MenuItem>();
    nodes.forEach((n) => byId.set(n.id, { label: decodeEntities(n.label), path: toPath(n.url), children: [] }));
    const roots: MenuItem[] = [];
    nodes.forEach((n) => {
      const item = byId.get(n.id)!;
      const parent = n.parentId ? byId.get(n.parentId) : null;
      (parent ? parent.children : roots).push(item);
    });
    return roots;
  } catch {
    return null;
  }
});

/* ----------------------------------------------------------------------------
 * Rank Math SEO head (needs "Headless CMS Support" enabled in Rank Math)
 * ------------------------------------------------------------------------- */

export async function getRankMathHead(path: string): Promise<string | null> {
  try {
    const { data } = await wpFetch<{ success?: boolean; head?: string }>(
      `/rankmath/v1/getHead?${qs({ url: `${WP_URL}${path}` })}`,
      { tags: ["seo"] },
    );
    return data?.success && data.head ? data.head : null;
  } catch {
    return null;
  }
}
