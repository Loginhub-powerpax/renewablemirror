import type { Metadata, Viewport } from "next";
import { Encode_Sans_Condensed, Roboto } from "next/font/google";
import Script from "next/script";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { getAds } from "@/lib/ads";
import AgentTools from "@/components/AgentTools";
import Analytics from "@/components/Analytics";
import { GA_ID, LOGO_URL, SITE_NAME, SITE_TAGLINE, SITE_URL, WP_URL } from "@/lib/config";
import { INDEX_ROBOTS } from "@/lib/seo";
import "./globals.css";

const body = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-body", display: "swap" });
const heading = Encode_Sans_Condensed({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-heading", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} – ${SITE_TAGLINE}`, template: `%s - ${SITE_NAME}` },
  description: "Stay updated with the latest renewable energy news from India and the world: solar, wind, energy storage, green hydrogen, policy and business.",
  icons: { icon: LOGO_URL, apple: LOGO_URL },
  alternates: { types: { "application/rss+xml": `${SITE_URL}/feed/`, "text/plain": `${SITE_URL}/llms.txt` } },
  openGraph: { siteName: SITE_NAME, locale: "en_US", type: "website" },
  // default for every page (homepage, sections, legal pages); pages that must not be indexed override it
  robots: INDEX_ROBOTS,
};

export const viewport: Viewport = { themeColor: "#E60000" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { adsenseClient } = await getAds();
  return (
    <html lang="en" className={`${body.variable} ${heading.variable}`}>
      <head>
        {/* If an image from the CDN fails, load the same file straight from WordPress: from data-fallback,
            or worked out from the optimizer URL (saves repeating a fallback URL on every post image) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.addEventListener("error",function(e){var t=e.target,f;if(!t||t.tagName!=="IMG"||t.dataset.fellBack)return;f=t.dataset.fallback;if(!f&&t.src.indexOf("/_next/image")>-1){f=(new URL(t.src).searchParams.get("url")||"").match(/\\/wp-content\\/[^?#]+/);f=f&&${JSON.stringify(WP_URL)}+f[0]}if(f){t.dataset.fellBack="1";t.removeAttribute("srcset");t.src=f}},true)`,
          }}
        />
      </head>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <AgentTools />
        {GA_ID && <Analytics gaId={GA_ID} />}
        {adsenseClient && (
          // Google AdSense auto ads (same publisher account as the WordPress site)
          <Script
            id="adsense"
            async
            strategy="lazyOnload"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
          />
        )}
      </body>
    </html>
  );
}
