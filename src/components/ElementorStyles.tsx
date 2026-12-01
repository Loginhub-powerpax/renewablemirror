import { WP_URL } from "@/lib/config";

const KIT_ID = process.env.ELEMENTOR_KIT_ID || "3395";
const EL = `${WP_URL}/wp-content/plugins/elementor/assets`;

/**
 * Loads Elementor's stylesheets from WordPress so pages designed in Elementor
 * (About, Advertise, Magazines, Contact…) look the same on the Next.js site.
 * React 19 hoists these <link> tags into <head>.
 */
export default function ElementorStyles({ html }: { html: string }) {
  const ids = Array.from(new Set(Array.from(html.matchAll(/data-elementor-id="(\d+)"/g)).map((m) => m[1])));
  if (!ids.length) return null;

  const widgets = Array.from(new Set(Array.from(html.matchAll(/data-widget_type="([a-z0-9-]+)\./g)).map((m) => m[1])));
  const hrefs = [
    `${EL}/css/frontend.min.css`,
    `${EL}/lib/font-awesome/css/all.min.css`,
    ...widgets.map((w) => `${EL}/css/widget-${w}.min.css`),
    `${WP_URL}/wp-content/uploads/elementor/css/post-${KIT_ID}.css`,
    ...ids.map((id) => `${WP_URL}/wp-content/uploads/elementor/css/post-${id}.css`),
  ];

  return (
    <>
      {hrefs.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
    </>
  );
}
