export const WP_URL = (process.env.WORDPRESS_URL || "https://www.renewablemirror.com").replace(/\/$/, "");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.renewablemirror.com").replace(/\/$/, "");
export const REVALIDATE = Number(process.env.REVALIDATE_SECONDS || 300);

// Every host WordPress content may still point at. Always includes the old domain and the
// broken "www.renewablemirror.tresubmedia.com" that the migration's search-replace produced.
const KNOWN_HOSTS = ["www.renewablemirror.com", "renewablemirror.com", "renewablemirror.tresubmedia.com", "www.renewablemirror.tresubmedia.com"];

export const LEGACY_HOSTS = Array.from(
  new Set(
    (process.env.WP_LEGACY_HOSTS || "")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
      .concat(KNOWN_HOSTS, new URL(WP_URL).hostname),
  ),
)
  // longest first, so "www.x.tresubmedia.com" is matched before "x.tresubmedia.com"
  .sort((a, b) => b.length - a.length);

export const SITE_NAME = "Renewable Mirror";
export const SITE_TAGLINE = "Renewable Energy News & Insights India";
export const LOGO_URL = `${WP_URL}/wp-content/uploads/2025/03/logo-home-2.png`;

export const SITE_DESCRIPTION =
  "India's magazine for the renewable energy industry: news, interviews and analysis on solar, wind, energy storage, green hydrogen, policy and the business of clean energy.";

/** Publisher details (from the Contact Us page). Used in JSON-LD, llms.txt, the footer and the MCP server. */
export const ORG = {
  legalName: "Tresub Media Pvt. Ltd.",
  email: "neha@renewablemirror.com",
  telephone: "+91-120-5162126",
  address: {
    streetAddress: "Office No. 14130 / 14130 A, 14th Floor, Gaur City Mall, Sector-04",
    addressLocality: "Greater Noida (West)",
    addressRegion: "Uttar Pradesh",
    postalCode: "201301",
    addressCountry: "IN",
  },
  sameAs: [
    "https://www.facebook.com/RenewableMirrorMagazine/",
    "https://x.com/renewablemirror",
    "https://www.linkedin.com/company/renewablemirror/",
    "https://www.instagram.com/renewablemirror/",
    "https://www.youtube.com/@renewablemirror9075",
  ],
};

/** Legal pages (served by src/app/terms-of-use and src/app/privacy-policy, text in src/lib/legal.ts). */
export const TERMS_PATH = "/terms-of-use/";
export const PRIVACY_PATH = "/privacy-policy/";

/** Google Analytics 4 measurement ID (G-XXXXXXXXXX). Empty = analytics off. */
export const GA_ID = (process.env.NEXT_PUBLIC_GA_ID || "").trim();

export const POSTS_PER_PAGE = 12;

/** Category sections shown on the home page, in order. */
export const HOME_SECTIONS = [
  "national-news",
  "international-news",
  "solar-pv",
  "energy-storage",
  "interview",
  "business",
  "wind-power",
  "green-ammonia-hydrogen",
  "sustainable-transport",
  "appointments",
];
