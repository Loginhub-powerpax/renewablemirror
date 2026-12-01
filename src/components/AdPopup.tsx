"use client";

import { useEffect, useState } from "react";
import type { Ad } from "@/lib/ads";
import { sizedImage } from "@/lib/image-loader";

/** Home page popup banner (managed in WordPress as the "popup" HTML widget on the home page). */
export default function AdPopup({ ad }: { ad: Ad }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const key = "rm-popup:" + ad.image;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage blocked: still show */
    }
    // Open on the visitor's first interaction (scroll / tap / mouse / key).
    // This keeps the popup from delaying the page's main content (better Core Web Vitals).
    const events = ["scroll", "pointerdown", "pointermove", "keydown", "touchstart"] as const;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      if (done) return;
      done = true;
      cleanup();
      timer = setTimeout(() => setOpen(true), 600);
    };
    const cleanup = () => events.forEach((e) => window.removeEventListener(e, show));
    events.forEach((e) => window.addEventListener(e, show, { passive: true, once: true }));
    return () => {
      cleanup();
      clearTimeout(timer);
    };
  }, [ad.image]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="ad-popup" role="dialog" aria-modal="true" aria-label="Advertisement" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="ad-popup__box">
        <button type="button" className="ad-popup__close" aria-label="Close" onClick={() => setOpen(false)}>
          ×
        </button>
        {ad.link ? (
          <a href={ad.link} target="_blank" rel="sponsored noopener">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sizedImage(ad.image, 1500)} data-fallback={ad.fallback} suppressHydrationWarning alt={ad.alt} />
          </a>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sizedImage(ad.image, 1500)} data-fallback={ad.fallback} suppressHydrationWarning alt={ad.alt} />
        )}
      </div>
    </div>
  );
}
