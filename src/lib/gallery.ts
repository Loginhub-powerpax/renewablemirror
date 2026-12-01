import { parse } from "node-html-parser";
import { cache } from "react";
import { decodeEntities, normalizeAssetUrl } from "./html";
import { originUrl, toOrigin } from "./image-loader";
import { getPageBySlug, type Post } from "./wp";

/**
 * The Gallery page is still edited in WordPress (Pages → Gallery, Elementor):
 *  - every image on the page becomes a photo
 *  - every YouTube video (Elementor video widget, embed or link) becomes a video
 * Next.js renders them with its own fast layout + lightbox.
 */

export type GalleryPhoto = { src: string; fallback: string; width: number; height: number; alt: string };
export type GalleryVideo = { id: string; title: string; thumb: string };
export type Gallery = { page: Post; photos: GalleryPhoto[]; videos: GalleryVideo[] };

const YT_ID = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/;

/** Real video titles from YouTube's public oEmbed API (cached for a day). */
async function videoTitle(id: string): Promise<string> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=https://youtu.be/${id}&format=json`, {
      next: { revalidate: 86400, tags: ["gallery"] },
    });
    if (!res.ok) return "";
    return decodeEntities((await res.json()).title || "");
  } catch {
    return "";
  }
}

/** Biggest URL WordPress offers for an image (from srcset), without size params. */
function fullImageUrl(img: ReturnType<typeof parse>): string {
  const src = img.getAttribute("src") || img.getAttribute("data-src") || "";
  return toOrigin(normalizeAssetUrl(decodeEntities(src).replace(/\?.*$/, "")));
}

export const getGallery = cache(async (slug = "gallery"): Promise<Gallery | null> => {
  const page = await getPageBySlug(slug);
  if (!page) return null;
  const doc = parse(page.content);

  // Videos (collect first, so their thumbnails aren't counted as photos)
  const ids: string[] = [];
  const addId = (s: string | undefined) => {
    const m = s && decodeEntities(s).replace(/\\\//g, "/").match(YT_ID);
    if (m && !ids.includes(m[1])) ids.push(m[1]);
  };
  for (const el of doc.querySelectorAll("[data-settings]")) addId(el.getAttribute("data-settings"));
  for (const el of doc.querySelectorAll("iframe")) addId(el.getAttribute("src") || el.getAttribute("data-src"));
  for (const el of doc.querySelectorAll("a")) addId(el.getAttribute("href"));
  doc.querySelectorAll('[data-widget_type^="video"], .elementor-widget-video, iframe').forEach((el) => el.remove());

  // Photos
  const seen = new Set<string>();
  const photos: GalleryPhoto[] = [];
  for (const img of doc.querySelectorAll("img")) {
    const src = fullImageUrl(img);
    if (!src || !src.includes("/wp-content/") || seen.has(src)) continue;
    seen.add(src);
    const width = Number(img.getAttribute("width")) || 1600;
    const height = Number(img.getAttribute("height")) || 1067;
    photos.push({ src, fallback: originUrl(src), width, height, alt: decodeEntities(img.getAttribute("alt") || "") });
  }

  const titles = await Promise.all(ids.map(videoTitle));
  const videos = ids.map((id, i) => ({
    id,
    title: titles[i] || "Renewable Mirror video",
    thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  }));

  return { page, photos, videos };
});
