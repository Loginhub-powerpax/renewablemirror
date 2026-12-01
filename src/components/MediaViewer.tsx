"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryPhoto, GalleryVideo } from "@/lib/gallery";
import photonLoader from "@/lib/image-loader";

type Open = { kind: "photo"; index: number } | { kind: "video"; id: string; title: string } | null;

/**
 * Full-screen viewer for the gallery page. The grid itself is server-rendered;
 * this component listens for clicks on [data-photo-index] / [data-video-id].
 * Photos: arrows, keyboard (← → Esc), swipe, counter, thumbnail strip.
 * Videos: YouTube player is only loaded when a video is opened.
 */
export default function MediaViewer({ targetId, photos }: { targetId: string; photos: GalleryPhoto[] }) {
  const [open, setOpen] = useState<Open>(null);
  const touchX = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const close = useCallback(() => setOpen(null), []);
  const go = useCallback(
    (delta: number) =>
      setOpen((o) => (o?.kind === "photo" ? { kind: "photo", index: (o.index + delta + photos.length) % photos.length } : o)),
    [photos.length],
  );

  // open from the server-rendered grid
  useEffect(() => {
    const root = document.getElementById(targetId);
    if (!root) return;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-photo-index], [data-video-id]");
      if (!el) return;
      e.preventDefault();
      lastFocus.current = el;
      if (el.dataset.videoId) setOpen({ kind: "video", id: el.dataset.videoId, title: el.dataset.videoTitle || "" });
      else setOpen({ kind: "photo", index: Number(el.dataset.photoIndex) });
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, [targetId]);

  // keyboard, scroll lock, focus
  useEffect(() => {
    if (!open) {
      lastFocus.current?.focus();
      return;
    }
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close, go]);

  if (!open) return null;

  if (open.kind === "video") {
    return (
      <div className="viewer" role="dialog" aria-modal="true" aria-label={open.title || "Video"} onClick={(e) => e.target === e.currentTarget && close()}>
        <button ref={closeBtn} type="button" className="viewer-close" aria-label="Close" onClick={close}>×</button>
        <div className="viewer-video">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${open.id}?autoplay=1&rel=0`}
            title={open.title || "YouTube video"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        {open.title && <p className="viewer-caption">{open.title}</p>}
      </div>
    );
  }

  const photo = photos[open.index];
  const big = (p: GalleryPhoto) => photonLoader({ src: p.src, width: 1600, quality: 80 });
  const next = photos[(open.index + 1) % photos.length];

  return (
    <div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${open.index + 1} of ${photos.length}`}
      onClick={(e) => e.target === e.currentTarget && close()}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="viewer-top">
        <span className="viewer-count">
          {open.index + 1} / {photos.length}
        </span>
        <button ref={closeBtn} type="button" className="viewer-close" aria-label="Close" onClick={close}>×</button>
      </div>

      <figure className="viewer-stage" onClick={(e) => e.target === e.currentTarget && close()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photo.src} src={big(photo)} data-fallback={photo.fallback} suppressHydrationWarning alt={photo.alt || `Gallery photo ${open.index + 1}`} />
        {photo.alt && <figcaption className="viewer-caption">{photo.alt}</figcaption>}
      </figure>
      {/* preload the next photo */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={big(next)} alt="" hidden />

      {photos.length > 1 && (
        <>
          <button type="button" className="viewer-nav viewer-prev" aria-label="Previous photo" onClick={() => go(-1)}>‹</button>
          <button type="button" className="viewer-nav viewer-next" aria-label="Next photo" onClick={() => go(1)}>›</button>
          <div className="viewer-thumbs">
            {photos.map((p, i) => (
              <button
                key={p.src}
                type="button"
                className={i === open.index ? "is-active" : undefined}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === open.index || undefined}
                onClick={() => setOpen({ kind: "photo", index: i })}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photonLoader({ src: p.src, width: 96 })} data-fallback={p.fallback} suppressHydrationWarning alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export type { GalleryVideo };
