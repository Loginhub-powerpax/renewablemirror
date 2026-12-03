/**
 * Markdown versions of the site's pages, for AI agents (Accept: text/markdown, llms.txt, MCP).
 * A Markdown page costs an agent a small fraction of the tokens of the HTML page.
 */
import { parse, type HTMLElement, type Node } from "node-html-parser";
import { HOME_SECTIONS, ORG, POSTS_PER_PAGE, PRIVACY_PATH, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, TERMS_PATH } from "./config";
import { decodeEntities, demoteH1, rewriteHtml, stripTags, truncate } from "./html";
import { LEGAL_DOCS, legalToMarkdown } from "./legal";
import { disclosureText, sponsorOf } from "./sponsored";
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
} from "./wp";

/* ----------------------------------------------------------------------------
 * HTML -> Markdown
 * ------------------------------------------------------------------------- */

const SKIP = new Set(["script", "style", "noscript", "svg", "form", "button", "input", "select", "textarea", "template", "nav", "canvas"]);
const BLOCK = new Set(["p", "div", "section", "article", "header", "footer", "main", "aside", "figure", "figcaption", "address", "center", "dl", "dd", "dt"]);

const abs = (url: string) => (url.startsWith("/") && !url.startsWith("//") ? SITE_URL + url : url);
const esc = (s: string) => s.replace(/([\\`*_[\]])/g, "\\$1");

function inline(nodes: Node[]): string {
  return nodes.map(convert).join("").replace(/[ \t]+/g, " ");
}

function convert(node: Node): string {
  if (node.nodeType === 3) return esc(decodeEntities(node.rawText).replace(/\s+/g, " "));
  if (node.nodeType !== 1) return "";
  const el = node as HTMLElement;
  const tag = el.rawTagName?.toLowerCase() || "";
  if (SKIP.has(tag)) return "";
  const kids = el.childNodes;

  switch (tag) {
    case "h1": case "h2": case "h3": case "h4": case "h5": case "h6": {
      const text = inline(kids).trim();
      return text ? `\n\n${"#".repeat(Number(tag[1]))} ${text}\n\n` : "";
    }
    case "br":
      return "  \n";
    case "hr":
      return "\n\n---\n\n";
    case "strong": case "b": {
      const t = inline(kids).trim();
      return t ? `**${t}** ` : "";
    }
    case "em": case "i": {
      const t = inline(kids).trim();
      return t ? `*${t}* ` : "";
    }
    case "code":
      return "`" + el.text + "`";
    case "pre":
      return "\n\n```\n" + el.text.trim() + "\n```\n\n";
    case "a": {
      const href = el.getAttribute("href") || "";
      const text = inline(kids).trim();
      if (!text) return "";
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return text;
      return `[${text}](${abs(href)})`;
    }
    case "img": {
      const src = el.getAttribute("data-src") || el.getAttribute("src") || "";
      const alt = (el.getAttribute("alt") || "").trim();
      // decorative / tracking images add tokens and no meaning
      return src && alt && !src.startsWith("data:") ? `![${esc(alt)}](${abs(src)})` : "";
    }
    case "iframe": {
      const src = el.getAttribute("src") || "";
      return src ? `\n\n[Embedded media](${abs(src)})\n\n` : "";
    }
    case "blockquote": {
      const body = blocks(kids).trim();
      return body ? "\n\n" + body.split("\n").map((l) => "> " + l).join("\n") + "\n\n" : "";
    }
    case "ul": case "ol": {
      let n = 0;
      const items = kids
        .filter((k) => k.nodeType === 1 && (k as HTMLElement).rawTagName?.toLowerCase() === "li")
        .map((li) => {
          const body = blocks(li.childNodes).trim().replace(/\n+/g, "\n   ");
          return body ? `${tag === "ol" ? `${++n}.` : "-"} ${body}` : "";
        })
        .filter(Boolean);
      return items.length ? `\n\n${items.join("\n")}\n\n` : "";
    }
    case "table": {
      const rows = el.querySelectorAll("tr").map((tr) =>
        tr.querySelectorAll("th,td").map((c) => inline(c.childNodes).trim().replace(/\|/g, "\\|").replace(/\n/g, " ")),
      ).filter((r) => r.some(Boolean));
      if (!rows.length) return "";
      const width = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => "| " + Array.from({ length: width }, (_, i) => r[i] || "").join(" | ") + " |";
      return `\n\n${line(rows[0])}\n|${" --- |".repeat(width)}\n${rows.slice(1).map(line).join("\n")}\n\n`;
    }
    default:
      if (BLOCK.has(tag) || tag === "li") return `\n\n${blocks(kids)}\n\n`;
      return inline(kids);
  }
}

function blocks(nodes: Node[]): string {
  return nodes.map(convert).join("");
}

/** Converts WordPress article HTML to compact Markdown. */
export function htmlToMarkdown(html: string): string {
  // drop leftover WordPress shortcodes like [caption id="…"] / [/caption]
  const cleaned = demoteH1(rewriteHtml(html)).replace(/\[\/?[a-z_][\w-]*(?:\s[^\]\n]*)?\]/gi, "");
  const root = parse(cleaned, { comment: false });
  return blocks(root.childNodes)
    .split("\n")
    .map((l) =>
      l
        .replace(/[ \t]+$/, (m) => (m.length >= 2 ? "  " : "")) // keep "  " hard line breaks from <br>
        .replace(/^[ \t]+(?=[^ \t\-\d>])/, ""), // un-indent text, but keep list continuation indents
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ----------------------------------------------------------------------------
 * Page builders
 * ------------------------------------------------------------------------- */

const fmtDate = (iso: string) => iso.slice(0, 10);

export function postListItem(p: PostSummary, withExcerpt = true): string {
  const summary = withExcerpt && p.excerpt ? `: ${truncate(stripTags(p.excerpt), 200)}` : "";
  return `- [${esc(p.title)}](${SITE_URL}${p.path}) (${fmtDate(p.date)})${summary}`;
}

export function entryToMarkdown(entry: Post): string {
  const meta = [
    entry.type === "post" ? `Published: ${fmtDate(entry.date)}` : null,
    entry.modified && entry.modified !== entry.date ? `Updated: ${fmtDate(entry.modified)}` : null,
    entry.author ? `Author: ${entry.author.name}` : null,
    entry.categories.length ? `Categories: ${entry.categories.filter((c) => c.slug !== "all-news").map((c) => c.name).join(", ")}` : null,
    entry.tags.length ? `Tags: ${entry.tags.map((t) => t.name).join(", ")}` : null,
    `URL: ${SITE_URL}${entry.path}`,
  ].filter(Boolean);
  const image = entry.image ? `\n![${esc(entry.image.alt || entry.title)}](${entry.image.src})\n` : "";
  const disclosure = entry.type === "post" ? disclosureText(entry, sponsorOf(entry)) : null;
  return `# ${entry.title}\n\n${meta.join("  \n")}\n${disclosure ? `\n> ${disclosure}\n` : ""}${image}\n${htmlToMarkdown(entry.content)}\n\n---\n\nSource: ${SITE_NAME} (${SITE_URL}/)\n`;
}

function archiveToMarkdown(title: string, description: string | undefined, base: string, page: number, items: PostSummary[], totalPages: number) {
  const nav = [
    page > 1 ? `[Newer articles](${SITE_URL}${base}${page - 1 > 1 ? `page/${page - 1}/` : ""})` : null,
    page < totalPages ? `[Older articles](${SITE_URL}${base}page/${page + 1}/)` : null,
  ].filter(Boolean);
  return [
    `# ${title}${page > 1 ? ` (page ${page} of ${totalPages})` : ""}`,
    description ? `> ${stripTags(description)}` : null,
    items.length ? items.map((p) => postListItem(p)).join("\n") : "No articles yet.",
    nav.length ? nav.join(" · ") : null,
  ]
    .filter(Boolean)
    .join("\n\n") + "\n";
}

export async function homeMarkdown(): Promise<string> {
  const [latest, cats] = await Promise.all([getPosts({ perPage: 20 }), getCategories().catch(() => [])]);
  const sections = HOME_SECTIONS.map((s) => cats.find((c) => c.slug === s)).filter((c) => c !== undefined);
  const a = ORG.address;
  return `# ${SITE_NAME} – ${SITE_TAGLINE}

> ${SITE_DESCRIPTION}

## Latest news

${latest.items.map((p) => postListItem(p)).join("\n")}

[All news](${SITE_URL}/all-news/)

## Sections

${sections.map((c) => `- [${c.name}](${SITE_URL}/${c.slug}/)`).join("\n")}
- [Interviews](${SITE_URL}/interviews/)
- [Magazines](${SITE_URL}/magazines/)

## About

${SITE_NAME} is published by ${ORG.legalName}.

- Email: ${ORG.email}
- Phone: ${ORG.telephone}
- Address: ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, India
- [About us](${SITE_URL}/about-us/) · [Contact](${SITE_URL}/contact-us/) · [Advertise](${SITE_URL}/advertise/) · [Terms of use](${SITE_URL}${TERMS_PATH}) · [Privacy policy](${SITE_URL}${PRIVACY_PATH})
- Search: ${SITE_URL}/search/?q={query}
`;
}

/**
 * Markdown for any public path on the site, mirroring the routing of app/[...slug]/page.tsx.
 * Returns null when the path is not a known page.
 */
export async function markdownForPath(pathname: string): Promise<string | null> {
  const slug = pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s).toLowerCase());
  if (slug.length === 0) return homeMarkdown();

  // built-in legal pages (a WordPress version replaces the built-in text, as on the HTML page)
  const legal = LEGAL_DOCS.find((d) => d.path === `/${slug.join("/")}/`);
  if (legal) {
    for (const s of legal.wpSlugs) {
      const wp = await getPageBySlug(s).catch(() => null);
      if (wp?.content) return entryToMarkdown({ ...wp, path: legal.path });
    }
    return legalToMarkdown(legal);
  }

  const [first, second, ...rest] = slug;
  const pageOf = (r: string[]) => (r.length === 0 ? 1 : r.length === 2 && r[0] === "page" && /^\d+$/.test(r[1]) ? Number(r[1]) : null);

  const archive = async (title: string, description: string | undefined, base: string, page: number, q: { categories?: number; tags?: number; author?: number }) => {
    const posts = await getPosts({ ...q, page, perPage: POSTS_PER_PAGE });
    return page > 1 && posts.items.length === 0 ? null : archiveToMarkdown(title, description, base, page, posts.items, posts.totalPages);
  };

  if ((first === "category" || first === "tag" || first === "author") && second) {
    const page = pageOf(rest);
    if (page === null) return null;
    if (first === "category") {
      const cat = await getCategoryBySlug(second);
      return cat ? archive(cat.name, cat.description, `/category/${cat.slug}/`, page, { categories: cat.id }) : null;
    }
    if (first === "tag") {
      const tag = await getTagBySlug(second);
      return tag ? archive(`Tag: ${tag.name}`, tag.description, `/tag/${tag.slug}/`, page, { tags: tag.id }) : null;
    }
    const author = await getAuthorBySlug(second);
    return author ? archive(`Articles by ${author.name}`, author.description, `/author/${author.slug}/`, page, { author: author.id }) : null;
  }

  const page = pageOf(slug.slice(1));
  if (page !== null) {
    const cat = await getCategoryBySlug(first);
    if (cat) return archive(cat.name, cat.description, `/${cat.slug}/`, page, { categories: cat.id });
    if (page > 1) return null;
    const post = await getPostBySlug(first);
    if (post) return entryToMarkdown(post);
  }
  const entry = await getPageBySlug(slug[slug.length - 1]);
  return entry ? entryToMarkdown(entry) : null;
}
