import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Called by the WordPress plugin (wordpress/renewablemirror-headless.php)
 * whenever a post/page/category/menu changes, so the site updates instantly.
 *
 *   POST /api/revalidate/   header: x-revalidate-secret: <REVALIDATE_SECRET>
 *   body: { "paths": ["/some-post/"] }   (optional)
 */
export async function POST(req: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  const given = req.headers.get("x-revalidate-secret") || req.nextUrl.searchParams.get("secret");
  if (!secret || given !== secret) return NextResponse.json({ ok: false, error: "Invalid secret" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const paths: string[] = Array.isArray(body?.paths) ? body.paths.filter((p: unknown) => typeof p === "string") : [];

  // All WordPress data is tagged "wp": expire it so the next request fetches fresh content.
  revalidateTag("wp", { expire: 0 });
  revalidatePath("/", "layout");
  for (const p of paths) revalidatePath(p);

  return NextResponse.json({ ok: true, revalidated: ["wp", ...paths], at: new Date().toISOString() });
}
