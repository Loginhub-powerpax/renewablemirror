import { SITE_URL } from "@/lib/config";
import { markdownForPath } from "@/lib/markdown";

// Markdown version of any page. Reached through src/proxy.ts when a client sends
// "Accept: text/markdown" for a normal URL (e.g. GET / -> /markdown/).
export const revalidate = 300;

export async function GET(_req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  const pathname = path.length ? `/${path.join("/")}/` : "/";

  let md: string | null = null;
  try {
    md = await markdownForPath(pathname);
  } catch {
    return new Response("# Temporarily unavailable\n\nPlease try again shortly.\n", {
      status: 503,
      headers: { "Content-Type": "text/markdown; charset=utf-8", "Retry-After": "60" },
    });
  }

  const headers = {
    "Content-Type": "text/markdown; charset=utf-8",
    Vary: "Accept",
    // the HTML page is the canonical, indexable version
    Link: `<${SITE_URL}${pathname}>; rel="canonical"`,
    "X-Robots-Tag": "noindex",
    // never let a shared cache (Hostinger CDN) store this: it shares the page's URL, and a CDN that
    // ignores Vary: Accept would otherwise serve Markdown to browsers
    "Cache-Control": "private, no-store",
  };
  if (!md) return new Response(`# Page not found\n\nNothing lives at ${SITE_URL}${pathname}. See ${SITE_URL}/llms.txt for an index.\n`, { status: 404, headers });
  return new Response(md, { headers: { ...headers, "X-Markdown-Tokens": String(Math.ceil(md.length / 4)) } });
}
