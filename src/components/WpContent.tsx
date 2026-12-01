import { useId } from "react";
import WpEnhancer from "./WpEnhancer";

/**
 * WordPress HTML rendered on the server only (not repeated in the client JS payload).
 * A tiny client component adds forms / Elementor fixes / client-side links.
 */
export default function WpContent({ html, className }: { html: string; className?: string }) {
  const id = "wp-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <>
      <div id={id} className={className} dangerouslySetInnerHTML={{ __html: html }} />
      <WpEnhancer targetId={id} />
    </>
  );
}
