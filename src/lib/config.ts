export const WP_URL = (process.env.WORDPRESS_URL || "https://www.renewablemirror.com").replace(/\/$/, "");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.renewablemirror.com").replace(/\/$/, "");
export const REVALIDATE = Number(process.env.REVALIDATE_SECONDS || 300);

export const LEGACY_HOSTS = Array.from(
  new Set(
    (process.env.WP_LEGACY_HOSTS || "www.renewablemirror.com,renewablemirror.com")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
      .concat(new URL(WP_URL).hostname),
  ),
);

export const SITE_NAME = "Renewable Mirror";
export const SITE_TAGLINE = "Renewable Energy News & Insights India";
export const LOGO_URL = `${WP_URL}/wp-content/uploads/2025/03/logo-home-2.png`;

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
