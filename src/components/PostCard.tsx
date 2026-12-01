import Image from "next/image";
import Link from "next/link";
import { formatDate, truncate } from "@/lib/html";
import { originUrl } from "@/lib/image-loader";
import type { PostSummary } from "@/lib/wp";

type Variant = "overlay" | "hero" | "card" | "list" | "compact";

const SIZES: Record<Exclude<Variant, "compact">, string> = {
  overlay: "(max-width: 900px) 100vw, 50vw",
  hero: "(max-width: 900px) 100vw, 60vw",
  card: "(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 320px",
  list: "(max-width: 600px) 40vw, 240px",
};

export function mainCategory(post: PostSummary) {
  return post.categories.find((c) => !["all-news", "uncategorized"].includes(c.slug)) || post.categories[0];
}

export function CategoryBadge({ post, plain = false }: { post: PostSummary; plain?: boolean }) {
  const cat = mainCategory(post);
  if (!cat) return null;
  return (
    <Link href={`/${cat.slug}/`} className={plain ? "kicker" : "badge"}>
      {cat.name}
    </Link>
  );
}

export default function PostCard({
  post,
  variant = "card",
  priority = false,
}: {
  post: PostSummary;
  variant?: Variant;
  priority?: boolean;
}) {
  const img = post.image;
  return (
    <article className={`post-card post-card--${variant}`}>
      {img && (
        <Link href={post.path} className="post-card__media" tabIndex={-1} aria-hidden>
          {variant === "compact" ? (
            // fixed size thumbnail -> tiny srcset (1x / 2x)
            <Image src={img.src} alt="" width={96} height={96} style={{ objectFit: "cover" }} data-fallback={originUrl(img.src)} suppressHydrationWarning />
          ) : (
            <Image
              src={img.src}
              alt={img.alt || post.title}
              fill
              sizes={SIZES[variant]}
              preload={priority}
              fetchPriority={priority ? "high" : undefined}
              loading={priority ? "eager" : "lazy"}
              style={{ objectFit: "cover" }}
              data-fallback={originUrl(img.src)} suppressHydrationWarning
            />
          )}
        </Link>
      )}
      <div className="post-card__body">
        {variant !== "compact" && <CategoryBadge post={post} plain={variant !== "overlay"} />}
        <h3 className="post-card__title">
          <Link href={post.path}>{post.title}</Link>
        </h3>
        {(variant === "hero" || variant === "list" || variant === "overlay") && post.excerpt && (
          <p className="post-card__excerpt">{truncate(post.excerpt, variant === "list" ? 140 : 180)}</p>
        )}
        <div className="meta">
          <time dateTime={post.date + "Z"}>{formatDate(post.date)}</time>
        </div>
      </div>
    </article>
  );
}
