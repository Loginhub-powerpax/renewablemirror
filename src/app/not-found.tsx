import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container narrow error-page">
      <h1>Page not found</h1>
      <p>The article or page you are looking for may have moved or no longer exists.</p>
      <form action="/search/" className="search-big" role="search">
        <input type="search" name="q" placeholder="Search news…" aria-label="Search" />
        <button type="submit">Search</button>
      </form>
      <p><Link href="/">← Back to the home page</Link></p>
    </div>
  );
}
