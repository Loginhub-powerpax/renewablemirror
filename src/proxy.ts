import { NextResponse, type NextRequest } from "next/server";

/**
 * Content negotiation for AI agents: a request whose Accept header asks for text/markdown
 * gets the Markdown version of the page (served by app/markdown/[[...path]]/route.ts).
 * Thanks to the `has` matcher below, normal browser traffic never runs this code.
 */
export function proxy(request: NextRequest) {
  const accept = request.headers.get("accept") || "";
  // honour an explicit refusal like "text/markdown;q=0"
  const md = accept.split(",").find((part) => part.trim().toLowerCase().startsWith("text/markdown"));
  if (!md || /;\s*q=0(\.0*)?\s*($|;)/.test(md)) return NextResponse.next();

  const { pathname } = request.nextUrl;
  const url = request.nextUrl.clone();
  url.pathname = `/markdown${pathname.endsWith("/") ? pathname : pathname + "/"}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    {
      // pages only: skip Next internals, API/MCP routes, the markdown route itself and files (robots.txt, images…)
      source: "/((?!_next/|api/|mcp/|markdown/|\\.well-known/|.*\\.[a-zA-Z0-9]+$).*)",
      has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
    },
  ],
};
