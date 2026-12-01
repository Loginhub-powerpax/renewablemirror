import Link from "next/link";
import { IconArrow } from "./Icons";

export default function SectionTitle({ title, href, as: Tag = "h2" }: { title: string; href?: string; as?: "h2" | "h3" }) {
  return (
    <div className="section-head">
      <Tag className="section-title">
        <span>{title}</span>
      </Tag>
      {href && (
        <Link href={href} className="section-more">
          View all <IconArrow size={14} />
        </Link>
      )}
    </div>
  );
}
