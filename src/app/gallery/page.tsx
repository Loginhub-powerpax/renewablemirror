import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { IconArrow, IconYouTube, SOCIAL } from "@/components/Icons";
import MediaViewer from "@/components/MediaViewer";
import SectionTitle from "@/components/SectionTitle";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { getGallery } from "@/lib/gallery";
import { seoForEntry } from "@/lib/seo";
import "./gallery.css";

export const revalidate = 600;

const YOUTUBE = SOCIAL.find((s) => s.name === "YouTube")!.href;

export async function generateMetadata(): Promise<Metadata> {
  const g = await getGallery();
  if (!g) return { title: "Gallery" };
  const { metadata } = await seoForEntry(g.page);
  return {
    ...metadata,
    title: { absolute: `Photo & Video Gallery - ${SITE_NAME}` },
    description: "Photos and videos from Renewable Mirror: industry events, expos, award nights and exclusive interviews with leaders of India's clean-energy sector.",
  };
}

export default async function GalleryPage() {
  const g = await getGallery();
  if (!g) notFound();
  const { photos, videos } = g;
  const [featuredVideo, ...moreVideos] = videos;

  return (
    <div id="gallery">
      <header className="gallery-hero">
        <div className="container">
          <span className="eyebrow eyebrow--light">Gallery</span>
          <h1>Moments from India&apos;s clean-energy industry</h1>
          <p>Events, expos and conversations with the people shaping solar, wind, storage and green hydrogen in India.</p>
          <nav className="gallery-jump" aria-label="Gallery sections">
            {photos.length > 0 && (
              <a href="#photos">
                <strong>{photos.length}</strong> Photos
              </a>
            )}
            {videos.length > 0 && (
              <a href="#videos">
                <strong>{videos.length}</strong> Videos
              </a>
            )}
          </nav>
        </div>
      </header>

      <div className="container">
        {photos.length > 0 && (
          <section id="photos" className="gallery-section">
            <SectionTitle title="Photos" />
            <ul className="photo-grid">
              {photos.map((p, i) => (
                <li key={p.src} className={i === 0 ? "is-featured" : undefined}>
                  <button type="button" className="photo-tile" data-photo-index={i} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
                    <Image
                      src={p.src}
                      alt={p.alt || `Renewable Mirror event photo ${i + 1}`}
                      fill
                      sizes={i === 0 ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 600px) 50vw, (max-width: 1024px) 33vw, 25vw"}
                      preload={i === 0}
                      fetchPriority={i === 0 ? "high" : undefined}
                      loading={i < 3 ? "eager" : "lazy"}
                      style={{ objectFit: "cover" }}
                      data-fallback={p.fallback} suppressHydrationWarning
                    />
                    <span className="photo-zoom" aria-hidden>
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />
                      </svg>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {featuredVideo && (
          <section id="videos" className="gallery-section">
            <SectionTitle title="Videos" />
            <div className="video-layout">
              <VideoCard video={featuredVideo} featured />
              {moreVideos.length > 0 && (
                <ul className="video-grid">
                  {moreVideos.map((v) => (
                    <li key={v.id}>
                      <VideoCard video={v} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {photos.length === 0 && videos.length === 0 && <p className="gallery-empty">The gallery is being updated. Please check back soon.</p>}
      </div>

      <section className="yt-band">
        <div className="container yt-band-inner">
          <span className="yt-icon" aria-hidden>
            <IconYouTube size={34} />
          </span>
          <div>
            <h2>Watch more on YouTube</h2>
            <p>Interviews, event highlights and expert talks from the Renewable Mirror team.</p>
          </div>
          <a className="btn" href={YOUTUBE} target="_blank" rel="noopener noreferrer">
            Visit our channel <IconArrow size={16} />
          </a>
        </div>
      </section>

      <MediaViewer targetId="gallery" photos={photos} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ImageGallery",
            name: `${SITE_NAME} Gallery`,
            url: `${SITE_URL}/gallery/`,
            image: photos.map((p) => p.src),
          }),
        }}
      />
    </div>
  );
}

function VideoCard({ video, featured = false }: { video: { id: string; title: string; thumb: string }; featured?: boolean }) {
  return (
    <a
      href={`https://www.youtube.com/watch?v=${video.id}`}
      className={`video-card${featured ? " video-card--featured" : ""}`}
      data-video-id={video.id}
      data-video-title={video.title}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="video-thumb">
        <Image
          src={video.thumb}
          alt=""
          fill
          sizes={featured ? "(max-width: 1024px) 100vw, 60vw" : "(max-width: 600px) 100vw, 320px"}
          style={{ objectFit: "cover" }}
          data-fallback={video.thumb} suppressHydrationWarning
        />
        <span className="play" aria-hidden>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </span>
      <span className="video-title">{video.title}</span>
    </a>
  );
}
