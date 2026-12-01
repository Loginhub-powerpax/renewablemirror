import type { Ad } from "@/lib/ads";
import { sizedImage } from "@/lib/image-loader";

/**
 * One banner. Plain <img> so animated GIFs and any size from WordPress work as-is.
 * `maxWidth` = the widest the banner is ever shown (CSS px); the CDN serves a 2x version of that,
 * instead of the full-size upload.
 */
export function AdBanner({ ad, className, eager = false, maxWidth = 560 }: { ad: Ad; className?: string; eager?: boolean; maxWidth?: number }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={sizedImage(ad.image, maxWidth * 2)}
      data-fallback={ad.fallback}
      suppressHydrationWarning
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

export function AdList({ ads, className, label = true, maxWidth = 300 }: { ads: Ad[]; className?: string; label?: boolean; maxWidth?: number }) {
  if (!ads.length) return null;
  return (
    <div className={`ad-list ${className || ""}`}>
      {label && <span className="ad-label">Advertisement</span>}
      {ads.map((ad, i) => (
        <AdBanner key={ad.image + i} ad={ad} maxWidth={maxWidth} />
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
              <img
                src={sizedImage(c.image, 240)}
                data-fallback={c.fallback}
                suppressHydrationWarning
                alt={c.alt}
                width={112}
                height={56}
                loading="lazy"
                decoding="async"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
