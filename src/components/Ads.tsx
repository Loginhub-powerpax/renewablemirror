import type { Ad } from "@/lib/ads";

/** One banner. Plain <img> so animated GIFs and any size from WordPress work as-is. */
export function AdBanner({ ad, className, eager = false }: { ad: Ad; className?: string; eager?: boolean }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={ad.image} data-fallback={ad.fallback} suppressHydrationWarning
      alt={ad.alt || "Advertisement"}
      width={ad.width}
      height={ad.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
  return (
    <div className={`ad ${className || ""}`}>
      {ad.link ? (
        <a href={ad.link} target="_blank" rel="sponsored noopener">
          {img}
        </a>
      ) : (
        img
      )}
    </div>
  );
}

export function AdList({ ads, className, label = true }: { ads: Ad[]; className?: string; label?: boolean }) {
  if (!ads.length) return null;
  return (
    <div className={`ad-list ${className || ""}`}>
      {label && <span className="ad-label">Advertisement</span>}
      {ads.map((ad, i) => (
        <AdBanner key={ad.image + i} ad={ad} />
      ))}
    </div>
  );
}

export function ClientLogos({ clients }: { clients: Ad[] }) {
  if (!clients.length) return null;
  // one copy only; CSS slides the row back and forth (no duplicated DOM)
  return (
    <section className="clients" aria-label="Our clients">
      <h2 className="section-title"><span>Our Clients</span></h2>
      <div className="clients-viewport">
        <ul className="clients-track">
          {clients.map((c, i) => (
            <li className="client-logo" key={c.image + i}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.image} data-fallback={c.fallback} suppressHydrationWarning alt={c.alt} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
