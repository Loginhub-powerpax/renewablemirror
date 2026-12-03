"use client";

import { useEffect } from "react";

/**
 * Sends a GA4 "sponsored_article_view" event when a paid article is opened, so every article of one
 * sponsor (e.g. all Eastman articles) can be reported together, next to their sponsor_click events.
 */
export default function SponsoredView({ sponsor, kind, title }: { sponsor: string; kind: string; title: string }) {
  useEffect(() => {
    let tries = 0;
    // gtag loads after the page becomes interactive: wait for it briefly
    const send = () => {
      const gtag = (window as Window & { gtag?: (...a: unknown[]) => void }).gtag;
      if (gtag) gtag("event", "sponsored_article_view", { sponsor, article_type: kind, article: location.pathname, article_title: title });
      else if (++tries < 20) setTimeout(send, 500);
    };
    send();
  }, [sponsor, kind, title]);
  return null;
}
