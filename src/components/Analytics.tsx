"use client";

import Script from "next/script";
import { useEffect } from "react";

/**
 * Google Analytics 4 + click tracking for sponsor links.
 * Enabled when NEXT_PUBLIC_GA_ID (e.g. "G-XXXXXXXXXX") is set at build time.
 *
 * Events sent to GA4:
 *  - page_view (automatic)
 *  - sponsor_click  { sponsor, link_url, article }  – click on a sponsor link in a paid article
 *                                                     (links tagged data-sponsor by lib/sponsored.ts)
 *  - outbound_click { link_domain, link_url, article } – any other link to another website
 */
type Gtag = (...args: unknown[]) => void;

export default function Analytics({ gaId }: { gaId: string }) {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.host === location.host || !/^https?:$/.test(a.protocol)) return;
      const gtag = (window as Window & { gtag?: Gtag }).gtag;
      if (!gtag) return;
      const sponsor = a.dataset.sponsor;
      gtag("event", sponsor ? "sponsor_click" : "outbound_click", {
        ...(sponsor ? { sponsor } : { link_domain: a.hostname }),
        link_url: a.href,
        article: location.pathname,
        transport_type: "beacon",
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag("js",new Date());gtag("config",${JSON.stringify(gaId)});`}
      </Script>
    </>
  );
}
