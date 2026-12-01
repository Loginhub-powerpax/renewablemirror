/**
 * Read-only tools for AI agents. Served over MCP at /mcp/ (app/mcp/route.ts) and
 * registered in the browser through WebMCP (components/AgentTools.tsx calls /mcp/).
 */
import { ORG, PRIVACY_PATH, SITE_DESCRIPTION, SITE_NAME, SITE_URL, TERMS_PATH } from "./config";
import { stripTags, truncate } from "./html";
import { markdownForPath } from "./markdown";
import { getCategoryBySlug, getPosts, type PostSummary } from "./wp";

export const MCP_SERVER_VERSION = "1.0.0";
/** Newest first; the server answers with the client's version when it is one of these. */
export const MCP_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

type JsonSchema = Record<string, unknown>;
export type AgentTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  run: (args: Record<string, unknown>) => Promise<string>;
};

const list = (items: PostSummary[]) =>
  items.length
    ? items
        .map((p) => `- [${p.title}](${SITE_URL}${p.path}) (${p.date.slice(0, 10)})${p.excerpt ? `\n  ${truncate(stripTags(p.excerpt), 220)}` : ""}`)
        .join("\n")
    : "No articles found.";

const int = (v: unknown, def: number, min: number, max: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

export const AGENT_TOOLS: AgentTool[] = [
  {
    name: "search_articles",
    title: "Search articles",
    description: `Full-text search of ${SITE_NAME} news articles about renewable energy in India (solar, wind, storage, green hydrogen, policy, companies). Returns titles, URLs, dates and summaries, newest first.`,
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search keywords, e.g. 'BESS tender Rajasthan'", minLength: 1, maxLength: 100 },
        page: { type: "integer", description: "Results page (10 per page)", minimum: 1, default: 1 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    async run(args) {
      const query = String(args.query || "").trim().slice(0, 100);
      if (!query) throw new Error("query is required");
      const page = int(args.page, 1, 1, 100);
      const r = await getPosts({ search: query, page, perPage: 10 });
      return `# Results for "${query}" (page ${page} of ${Math.max(1, r.totalPages)}, ${r.total} articles)\n\n${list(r.items)}`;
    },
  },
  {
    name: "get_latest_articles",
    title: "Latest articles",
    description: `The newest ${SITE_NAME} articles, optionally from one section (e.g. national-news, international-news, solar-pv, energy-storage, wind-power, green-ammonia-hydrogen, business, appointments, interview).`,
    inputSchema: {
      type: "object",
      properties: {
        section: { type: "string", description: "Section (category) slug; omit for all sections" },
        limit: { type: "integer", description: "Number of articles (1-20)", minimum: 1, maximum: 20, default: 10 },
      },
      additionalProperties: false,
    },
    async run(args) {
      const limit = int(args.limit, 10, 1, 20);
      const slug = typeof args.section === "string" ? args.section.trim().toLowerCase() : "";
      const cat = slug ? await getCategoryBySlug(slug) : null;
      if (slug && !cat) throw new Error(`Unknown section "${slug}"`);
      const r = await getPosts({ perPage: limit, categories: cat?.id });
      return `# Latest ${cat ? cat.name : "news"}\n\n${list(r.items)}`;
    },
  },
  {
    name: "get_article",
    title: "Read article",
    description: `Full text of a ${SITE_NAME} article or page as Markdown, given its URL or path (e.g. ${SITE_URL}/some-article-slug/ or /about-us/).`,
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Article URL or path on this site" } },
      required: ["url"],
      additionalProperties: false,
    },
    async run(args) {
      const raw = String(args.url || "").trim();
      let path = raw;
      try {
        if (/^https?:\/\//i.test(raw)) {
          const u = new URL(raw);
          if (!/(^|\.)renewablemirror\.com$/i.test(u.hostname) && u.origin !== SITE_URL) throw new Error(`Only ${SITE_URL} URLs are supported`);
          path = u.pathname;
        }
      } catch (e) {
        throw e instanceof Error && e.message.startsWith("Only") ? e : new Error("Invalid URL");
      }
      if (!path.startsWith("/")) path = "/" + path;
      const md = await markdownForPath(path);
      if (!md) throw new Error(`No article or page found at ${path}`);
      return md;
    },
  },
  {
    name: "get_publication_info",
    title: "Publication and contact details",
    description: `About ${SITE_NAME}: publisher, contact email, phone, postal address and key pages (advertising, subscription, terms).`,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async run() {
      const a = ORG.address;
      return `# ${SITE_NAME}

${SITE_DESCRIPTION}

- Publisher: ${ORG.legalName}
- Email: ${ORG.email}
- Phone: ${ORG.telephone}
- Address: ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, India
- Website: ${SITE_URL}/
- About: ${SITE_URL}/about-us/
- Contact: ${SITE_URL}/contact-us/
- Advertise: ${SITE_URL}/advertise/
- Subscribe: ${SITE_URL}/subscription/
- Terms of use: ${SITE_URL}${TERMS_PATH}
- Privacy policy: ${SITE_URL}${PRIVACY_PATH}
- Social: ${ORG.sameAs.join(", ")}`;
    },
  },
];
