"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container narrow error-page">
      <h1>Something went wrong</h1>
      <p>We couldn&apos;t load this page right now. Please try again in a moment.</p>
      <button type="button" className="btn" onClick={() => reset()}>Try again</button>
    </div>
  );
}
