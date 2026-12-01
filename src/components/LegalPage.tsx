import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import WpContent from "@/components/WpContent";
import { SITE_URL } from "@/lib/config";
import { demoteH1, formatDate, rewriteHtml } from "@/lib/html";
import type { LegalDoc } from "@/lib/legal";
import { getPageBySlug, type Post } from "@/lib/wp";

/** The WordPress version of a legal page, if the team has published one. */
export async function wpLegalPage(doc: LegalDoc): Promise<Post | null> {
  for (const slug of doc.wpSlugs) {
    const page = await getPageBySlug(slug).catch(() => null);
    if (page?.content) return page;
  }
  return null;
}

export function legalMetadata(doc: LegalDoc): Metadata {
  return { title: doc.title, description: doc.description, alternates: { canonical: `${SITE_URL}${doc.path}` } };
}

/** Renders **bold** and [text](href) inside a paragraph string. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    const bold = part.match(/^\*\*(.+)\*\*$/);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      if (href.startsWith("/") && !href.endsWith(".txt")) return <Link key={i} href={href}>{label}</Link>;
      const external = /^https?:/.test(href);
      return <a key={i} href={href} {...(external ? { target: "_blank", rel: "noopener" } : {})}>{label}</a>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export default async function LegalPage({ doc }: { doc: LegalDoc }) {
  const wp = await wpLegalPage(doc);
  if (wp) {
    return (
      <div className="container narrow">
        <h1 className="single-title">{wp.title}</h1>
        <WpContent html={demoteH1(rewriteHtml(wp.content))} className="entry-content" />
      </div>
    );
  }
  return (
    <div className="container narrow">
      <h1 className="single-title">{doc.title}</h1>
      <p className="meta">Last updated: {formatDate(doc.updated + "T00:00:00Z")}</p>
      <div className="entry-content">
        {doc.sections.map((s, i) => (
          <Fragment key={i}>
            {s.heading && <h2>{s.heading}</h2>}
            {s.paragraphs.map((p, j) => (
              <p key={j}>{rich(p)}</p>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
