import type { Metadata } from "next";
import Pagination from "@/components/Pagination";
import PostCard from "@/components/PostCard";
import Sidebar from "@/components/Sidebar";
import { POSTS_PER_PAGE } from "@/lib/config";
import { getPosts } from "@/lib/wp";

type SP = Promise<{ q?: string; s?: string; page?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { q = "", s = "" } = await searchParams;
  const term = (q || s).trim();
  return { title: term ? `Search results for “${term}”` : "Search", robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const term = (sp.q || sp.s || "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const results = term ? await getPosts({ search: term, page, perPage: POSTS_PER_PAGE }) : null;

  return (
    <div className="container">
      <header className="archive-header">
        <span className="eyebrow">Search</span>
        <h1>{term ? <>Results for “{term}”</> : "Search Renewable Mirror"}</h1>
        <form action="/search/" className="search-big" role="search">
          <input type="search" name="q" defaultValue={term} placeholder="Solar, BESS, green hydrogen…" aria-label="Search" />
          <button type="submit">Search</button>
        </form>
        {results && <p>{results.total.toLocaleString("en-IN")} articles found</p>}
      </header>
      <div className="layout">
        <div className="content-col">
          {results && results.items.length === 0 && <p>No articles matched your search. Try a different keyword.</p>}
          {results && (
            <>
              <div className="stack">
                {results.items.map((p) => (
                  <PostCard key={p.id} post={p} variant="list" />
                ))}
              </div>
              <Pagination base="/search/" query={`q=${encodeURIComponent(term)}`} page={page} totalPages={results.totalPages} />
            </>
          )}
        </div>
        <Sidebar />
      </div>
    </div>
  );
}
