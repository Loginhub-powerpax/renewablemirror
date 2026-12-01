import { HOME_SECTIONS, ORG, PRIVACY_PATH, SITE_DESCRIPTION, SITE_NAME, SITE_URL, TERMS_PATH } from "@/lib/config";
import { stripTags, truncate } from "@/lib/html";
import { postListItem } from "@/lib/markdown";
import { getCategories, getPosts } from "@/lib/wp";

// llms.txt (https://llmstxt.org): "# " title, "> " summary, optional notes, then "## " sections of links.
export const revalidate = 3600;

export async function GET() {
  const [cats, latest] = await Promise.all([getCategories().catch(() => []), getPosts({ perPage: 15 }).catch(() => ({ items: [] }))]);
  const sectionCats = HOME_SECTIONS.map((s) => cats.find((c) => c.slug === s)).filter((c) => c !== undefined);
  const describe = (d?: string) => (d && stripTags(d) ? `: ${truncate(stripTags(d), 140)}` : "");

  const body = `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} is published monthly in print and online by ${ORG.legalName}, Greater Noida (West), Uttar Pradesh, India. Contact: ${ORG.email}, ${ORG.telephone}.

Every page on this site is also available as Markdown: request it with the header \`Accept: text/markdown\`. Search works at ${SITE_URL}/search/?q={query}. An MCP server is available at ${SITE_URL}/mcp/ (see ${SITE_URL}/.well-known/mcp/server-card.json).

## News sections

${sectionCats.map((c) => `- [${c.name}](${SITE_URL}/${c.slug}/)${describe(c.description)}`).join("\n")}
- [All news](${SITE_URL}/all-news/): every article, newest first
- [Interviews](${SITE_URL}/interviews/): conversations with renewable energy industry leaders
- [Cover stories](${SITE_URL}/category/cover-story/): the lead feature of each magazine issue

## Latest articles

${latest.items.map((p) => postListItem(p, false)).join("\n")}

## About the publication

- [About us](${SITE_URL}/about-us/): who we are and what we cover
- [Contact us](${SITE_URL}/contact-us/): editorial and business contact details
- [Magazines](${SITE_URL}/magazines/): digital editions of the monthly magazine
- [Subscription](${SITE_URL}/subscription/): subscribe to the print magazine
- [Advertise](${SITE_URL}/advertise/): advertising options and media kit
- [Editorial calendar](${SITE_URL}/editorial-calender/): planned topics for upcoming issues
- [Terms of use](${SITE_URL}${TERMS_PATH}): conditions for using this website and its content, including AI use
- [Privacy policy](${SITE_URL}${PRIVACY_PATH}): how personal data, cookies and advertising are handled

## Optional

- [Event calendar](${SITE_URL}/event-calender/): renewable energy events in India
- [Gallery](${SITE_URL}/gallery/): event photos and videos
- [RSS feed](${SITE_URL}/feed/): latest articles as RSS
- [Sitemap](${SITE_URL}/sitemap.xml): every article URL
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
