/**
 * Built-in legal pages (Terms of Use, Privacy Policy), used until the team publishes their own
 * versions in WordPress. One source for both the HTML pages and their Markdown versions.
 *
 * NOT LEGALLY REVIEWED – draft text. Have it checked before relying on it.
 * Paragraphs may contain Markdown-style links: [text](/path/ or mailto:…).
 * If robots.txt Content-Signal changes, update the "Automated access and AI use" section to match.
 */
import { GA_ID, ORG, PRIVACY_PATH, SITE_NAME, SITE_URL, TERMS_PATH } from "./config";

export type LegalDoc = {
  path: string;
  /** WordPress page slugs that replace this built-in text when published */
  wpSlugs: string[];
  title: string;
  description: string;
  updated: string;
  sections: { heading?: string; paragraphs: string[] }[];
};

const site = SITE_URL.replace(/^https?:\/\//, "");
const a = ORG.address;
const postal = `${ORG.legalName}, ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, India`;
const contact = `[${ORG.email}](mailto:${ORG.email}), [${ORG.telephone}](tel:${ORG.telephone.replace(/[^+\d]/g, "")})`;

export const TERMS: LegalDoc = {
  path: TERMS_PATH,
  wpSlugs: ["terms-of-use", "terms-and-conditions"],
  title: "Terms of Use",
  description: `Terms and conditions for using the ${SITE_NAME} website and its content.`,
  updated: "2026-12-01",
  sections: [
    {
      paragraphs: [
        `These terms apply to your use of ${site} (the "Website"), operated by ${ORG.legalName} ("we", "us"), publisher of ${SITE_NAME}. By using the Website you accept these terms. Our [Privacy Policy](${PRIVACY_PATH}) explains how we handle personal data.`,
      ],
    },
    {
      heading: "Content and copyright",
      paragraphs: [
        `All articles, interviews, photographs, magazine editions and other material on the Website are owned by ${ORG.legalName} or its licensors and are protected by copyright. You may read, share links to and quote short extracts from our content with clear attribution to ${SITE_NAME} and a link to the original article. Republishing full articles, or using our content for commercial purposes, requires our written permission.`,
      ],
    },
    {
      heading: "Automated access and AI use",
      paragraphs: [
        `Search engines may index the Website, and AI assistants may use our content to answer a user's question with attribution and a link to the source. Using our content to train or fine-tune AI models is not permitted without a licence from us. These preferences are also declared as Content Signals in our [robots.txt](/robots.txt).`,
      ],
    },
    {
      heading: "Accuracy of information",
      paragraphs: [
        "We work to keep our reporting accurate and up to date, but news, market data, tariffs and policy details change. Content is provided for general information only and is not investment, legal or technical advice. Please verify important information with the relevant authority or company before acting on it.",
      ],
    },
    {
      heading: "Advertising and sponsored content",
      paragraphs: [
        `The Website carries advertising and may carry sponsored content, which is identified as such. Advertisers are responsible for their own claims; an advertisement is not an endorsement by ${SITE_NAME}.`,
      ],
    },
    { heading: "Links to other websites", paragraphs: ["We are not responsible for the content or privacy practices of websites we link to."] },
    { heading: "Changes to these terms", paragraphs: ["We may update these terms from time to time. The version published on this page applies."] },
    {
      heading: "Contact",
      paragraphs: [`Questions about these terms or permission requests: ${contact}. ${postal}.`],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  path: PRIVACY_PATH,
  wpSlugs: ["privacy-policy", "privacy"],
  title: "Privacy Policy",
  description: `How ${SITE_NAME} collects, uses and protects personal data, including cookies and advertising.`,
  updated: "2026-12-01",
  sections: [
    {
      paragraphs: [
        `This policy explains how ${ORG.legalName} ("we", "us"), publisher of ${SITE_NAME}, handles personal data when you use ${site} (the "Website"). We process personal data in line with India's Digital Personal Data Protection Act, 2023 and other applicable law.`,
      ],
    },
    {
      heading: "Information we collect",
      paragraphs: [
        "**Information you give us.** When you use a form on the Website (for example to contact us, subscribe to the magazine or enquire about advertising) we receive the details you enter, such as your name, email address, phone number, company, postal address and message.",
        "**Information collected automatically.** Like most websites, our servers and hosting providers record technical data about each visit, such as IP address, browser type, the pages requested and the time of the request. We use it to run, secure and improve the Website.",
        `**Cookies and similar technologies.** The Website uses cookies set by Google for advertising (see below)${GA_ID ? ", and Google Analytics cookies to measure how visitors use the Website, such as which pages are read and which links are clicked. Google Analytics reports are aggregated and do not identify you personally" : ""}. We also use your browser's session storage to remember that you have already seen an advertisement pop-up, so it is not shown again during the same visit. We do not use it to identify you.`,
      ],
    },
    {
      heading: "How we use information",
      paragraphs: [
        "We use personal data to reply to your enquiries, process magazine subscriptions and advertising requests, send you information you have asked for, operate and protect the Website, and meet our legal obligations. We do not sell your personal data.",
      ],
    },
    {
      heading: "Advertising and Google AdSense",
      paragraphs: [
        "We use Google AdSense to show advertisements. Google and its partners use cookies to serve ads based on your previous visits to this and other websites. Google's use of advertising cookies enables it and its partners to serve ads to you based on your visits to our Website and/or other sites on the internet.",
        "You can opt out of personalised advertising in [Google Ads Settings](https://adssettings.google.com/), and learn more at [How Google uses information from sites that use its services](https://policies.google.com/technologies/partner-sites). You can also opt out of some third-party vendors' use of cookies for personalised advertising at [www.aboutads.info](https://www.aboutads.info/choices/).",
        "Advertisements and banners from our own advertisers link to their websites, which have their own privacy policies.",
      ],
    },
    {
      heading: "Sharing information",
      paragraphs: [
        "We share personal data only with service providers that help us run the Website and our business (such as website hosting, our content management system and email), who may process it only on our instructions, and where the law requires it. Some of these providers may store data outside India.",
      ],
    },
    {
      heading: "How long we keep information",
      paragraphs: [
        "We keep enquiry and subscription details for as long as needed to deal with your request or subscription and to meet legal and accounting requirements, and then delete them. Server logs are kept for a limited period for security purposes.",
      ],
    },
    {
      heading: "Your rights and choices",
      paragraphs: [
        "You may ask us for a summary of the personal data we hold about you, to correct or update it, or to delete it, and you may withdraw consent you have given at any time. You can block or delete cookies in your browser settings; the Website will still work, though ads may be less relevant.",
        `To make a request or raise a concern, contact us at ${contact}. If you are not satisfied with our response, you may complain to the Data Protection Board of India.`,
      ],
    },
    {
      heading: "Children",
      paragraphs: ["The Website is intended for professionals in the energy industry and is not directed at children. We do not knowingly collect personal data from children."],
    },
    {
      heading: "Changes to this policy",
      paragraphs: ["We may update this policy from time to time. The date at the top shows when it last changed."],
    },
    {
      heading: "Contact",
      paragraphs: [`${postal}. Email: [${ORG.email}](mailto:${ORG.email}). Phone: [${ORG.telephone}](tel:${ORG.telephone.replace(/[^+\d]/g, "")}).`],
    },
  ],
};

export const LEGAL_DOCS = [TERMS, PRIVACY];

/** Markdown version (for agents). Site-relative links become absolute. */
export function legalToMarkdown(doc: LegalDoc): string {
  const abs = (s: string) => s.replace(/\]\(\//g, `](${SITE_URL}/`);
  const body = doc.sections
    .map((s) => [s.heading ? `## ${s.heading}` : null, ...s.paragraphs.map(abs)].filter(Boolean).join("\n\n"))
    .join("\n\n");
  return `# ${doc.title}\n\nLast updated: ${doc.updated}  \nURL: ${SITE_URL}${doc.path}\n\n${body}\n`;
}
