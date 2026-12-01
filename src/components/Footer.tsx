import Link from "next/link";
import { LOGO_URL, ORG, PRIVACY_PATH, SITE_NAME, TERMS_PATH } from "@/lib/config";
import { getCategories } from "@/lib/wp";
import { IconMail, SocialLinks } from "./Icons";

export default async function Footer() {
  const cats = (await getCategories().catch(() => []))
    .filter((c) => (c.count || 0) > 20 && !["uncategorized", "all-news"].includes(c.slug))
    .sort((a, b) => (b.count || 0) - (a.count || 0))
    .slice(0, 8);

  return (
    <footer className="site-footer">
      <div className="footer-cta">
        <div className="container footer-cta-inner">
          <div>
            <h2>Get India&apos;s clean-energy story every month</h2>
            <p>Subscribe to the Renewable Mirror magazine: news, interviews and market insight for solar, wind, storage and green hydrogen.</p>
          </div>
          <div className="footer-cta-actions">
            <Link href="/subscription/" className="btn btn-light">Subscribe</Link>
            <Link href="/advertise/" className="btn btn-outline">Advertise with us</Link>
          </div>
        </div>
      </div>

      <div className="container footer-grid">
        <div className="footer-about">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_URL} alt={SITE_NAME} width={120} height={85} className="footer-logo" loading="lazy" />
          <p>
            India&apos;s magazine for the renewable energy industry, covering solar, wind, storage, green hydrogen, policy and
            the business of clean energy.
          </p>
          <SocialLinks size={18} className="social footer-social" />
        </div>
        <div>
          <h3>Sections</h3>
          <ul>
            {cats.map((c) => (
              <li key={c.id}>
                <Link href={`/${c.slug}/`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Magazine</h3>
          <ul>
            <li><Link href="/magazines/">Magazines</Link></li>
            <li><Link href="/interviews/">Interviews</Link></li>
            <li><Link href="/category/cover-story/">Cover Story</Link></li>
            <li><Link href="/editorial-calender/">Editorial Calendar</Link></li>
            <li><Link href="/event-calender/">Event Calendar</Link></li>
            <li><Link href="/gallery/">Gallery</Link></li>
          </ul>
        </div>
        <div>
          <h3>Company</h3>
          <ul>
            <li><Link href="/about-us/">About Us</Link></li>
            <li><Link href="/advertise/">Advertise</Link></li>
            <li><Link href="/subscription/">Subscription</Link></li>
            <li><Link href="/contact-us/">Contact Us</Link></li>
            <li><Link href={TERMS_PATH}>Terms of Use</Link></li>
            <li><Link href={PRIVACY_PATH}>Privacy Policy</Link></li>
          </ul>
          <address className="footer-contact">
            <IconMail size={16} /> <a href={`mailto:${ORG.email}`}>{ORG.email}</a>
            <br />
            Phone: <a href={`tel:${ORG.telephone.replace(/[^+\d]/g, "")}`}>{ORG.telephone}</a>
          </address>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>© {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</span>
          <span>An outlook of the renewable &amp; green energy industry</span>
        </div>
      </div>
    </footer>
  );
}
