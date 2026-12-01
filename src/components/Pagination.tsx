import Link from "next/link";

/** WordPress-style pagination: /base/, /base/page/2/, ... (or ?page=2 when query is given) */
export default function Pagination({ base, page, totalPages, query }: { base: string; page: number; totalPages: number; query?: string }) {
  if (totalPages <= 1) return null;
  const href = (p: number) =>
    query !== undefined ? `${base}?${query}${p > 1 ? `&page=${p}` : ""}` : p <= 1 ? base : `${base}page/${p}/`;

  const pages = new Set<number>([1, totalPages]);
  for (let p = page - 2; p <= page + 2; p++) if (p >= 1 && p <= totalPages) pages.add(p);
  const sorted = Array.from(pages).sort((a, b) => a - b);

  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 && <Link href={href(page - 1)} rel="prev">← Prev</Link>}
      {sorted.map((p, i) => (
        <span key={p} style={{ display: "contents" }}>
          {i > 0 && p - sorted[i - 1] > 1 && <span className="gap">…</span>}
          {p === page ? <span aria-current="page" className="current">{p}</span> : <Link href={href(p)}>{p}</Link>}
        </span>
      ))}
      {page < totalPages && <Link href={href(page + 1)} rel="next">Next →</Link>}
    </nav>
  );
}
