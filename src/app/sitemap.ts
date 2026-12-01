import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { getAllPageRefs, getAllPostRefs, getCategories } from "@/lib/wp";

export const revalidate = 3600;

const EXCLUDED_PAGES = ["/cart/", "/cart-2/", "/checkout/", "/my-account/", "/shop/", "/elementor-11162/", "/interview2/"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, pages, cats] = await Promise.all([getAllPostRefs(), getAllPageRefs(), getCategories()]);
  const z = (d: string) => new Date(d + "Z");
  return [
    { url: `${SITE_URL}/`, changeFrequency: "hourly", priority: 1 },
    ...cats.filter((c) => (c.count || 0) > 0).map((c) => ({ url: `${SITE_URL}/${c.slug}/`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...pages
      .filter((p) => p.path !== "/" && !EXCLUDED_PAGES.includes(p.path))
      .map((p) => ({ url: `${SITE_URL}${p.path}`, lastModified: z(p.modified), priority: 0.5 })),
    ...posts.map((p) => ({ url: `${SITE_URL}${p.path}`, lastModified: z(p.modified), priority: 0.8 })),
  ];
}
