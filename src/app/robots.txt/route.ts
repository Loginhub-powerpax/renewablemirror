import { SITE_URL } from "@/lib/config";

// Hand-written instead of app/robots.ts: Next's robots metadata API can't emit Content-Signal lines.
// Content-Signal (https://contentsignals.org): how content may be used once it has been accessed.
//   search   – build a search index and show links/snippets: yes
//   ai-input – use as real-time input to answer a question (RAG, grounding): yes
//   ai-train – train or fine-tune AI models: no
// If you change these, update "Automated access and AI use" in src/lib/legal.ts (Terms of Use) to match.
export const dynamic = "force-static";

export function GET() {
  const body = `# Renewable Mirror – ${SITE_URL}
# Agent resources: ${SITE_URL}/llms.txt · ${SITE_URL}/.well-known/mcp/server-card.json
# Any page is also available as Markdown: send "Accept: text/markdown".

User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /search/
Disallow: /api/
Disallow: /wp-admin/

Sitemap: ${SITE_URL}/sitemap.xml
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
