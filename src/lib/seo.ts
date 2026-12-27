import "server-only";
import type { Metadata, MetadataRoute } from "next";
import { headers } from "next/headers";
import { emailOff } from "@/lib/config";
import { OPERATOR } from "@/lib/legal";

/**
 * Search engines (Google, Bing) and AI answer tools (ChatGPT, Claude, Perplexity, Google AI Overviews).
 * Only the public pages below may be listed. Every other page stays "noindex" (set in the root layout).
 * The site is listed only when all of these are true:
 *   - test mode is off (QP_SKIP_EMAIL_VERIFICATION is not "1"), because the test banner would show on Google;
 *   - QP_HIDE_FROM_SEARCH is not "1" (a switch to hide it again without a code change);
 *   - the page was asked for on the main address, so qaaraan-pay.vercel.app and preview links stay hidden.
 */
export const SITE_URL = "https://www.qaaraanpay.com";
const MAIN_HOST = new URL(SITE_URL).host;

export const SITE_NAME = "Qaaraan Pay";
export const SITE_SUMMARY =
  "Qaaraan Pay is a group savings app for families, mosques and friends in the UK who collect money together for one goal. Everyone in the group sees the same statement: money in, money out and what is left. The money stays in the group's own bank account.";

/** The public pages, with the words search engines show. English: Google sees the English pages. */
export const PUBLIC_PAGES = {
  "/": {
    title: "Qaaraan Pay: group savings app, every payment shown",
    description:
      "Save together for one goal. Everyone in your group sees every payment in and out, and the money stays in your group's own bank account. English and Somali.",
  },
  "/about": {
    title: "About Qaaraan Pay",
    description:
      "Why we built Qaaraan Pay, how it works and how it keeps your group's records private. For family collections, mosque projects and friends saving together.",
  },
  "/help": {
    title: "Help: questions and answers",
    description:
      "How to join a group, pay in and send proof, who can see your group, what it costs and what to do if you cannot sign in to Qaaraan Pay.",
  },
  "/book": {
    title: "Book a call",
    description: "Book a free 30-minute video call with Qaaraan Pay. Pick a day and a time, and we email you the video link.",
  },
  "/privacy": {
    title: "Privacy policy",
    description: "What Qaaraan Pay keeps, who in your group sees what, how long we keep it and your rights under UK law.",
  },
  "/terms": {
    title: "Terms of use",
    description: "The terms for using Qaaraan Pay: who can use it, the odayga and members, the fees, and closing your account.",
  },
} as const;
export type PublicPath = keyof typeof PUBLIC_PAGES;

/** The private parts of the site, kept out of robots.txt's allowed list. */
const PRIVATE_PATHS = ["/account", "/start", "/groups", "/staff", "/join", "/api", "/closed", "/check-email", "/forgot-password", "/reset-password"];

export function searchOnBySettings() {
  return !emailOff && process.env.QP_HIDE_FROM_SEARCH !== "1";
}

export function isMainHost(host: string | null | undefined) {
  return (host ?? "").toLowerCase().split(":")[0] === MAIN_HOST;
}

/** True when this request may be listed by search engines. */
export async function searchVisible() {
  if (!searchOnBySettings()) return false;
  const h = await headers();
  return isMainHost(h.get("x-forwarded-host") ?? h.get("host"));
}

/** Title, description, main address, link preview and robots for one public page. */
export async function publicPageMetadata(path: PublicPath): Promise<Metadata> {
  const page = PUBLIC_PAGES[path];
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  const visible = await searchVisible();
  return {
    title: path === "/" ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: SITE_NAME, title: page.title, description: page.description, url, locale: "en_GB" },
    twitter: { card: "summary_large_image", title: page.title, description: page.description },
    robots: visible ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export function robotsFor(visible: boolean): MetadataRoute.Robots {
  if (!visible) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

export function sitemapEntries(lastModified: Date): MetadataRoute.Sitemap {
  return (Object.keys(PUBLIC_PAGES) as PublicPath[]).map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/about" || path === "/help" || path === "/book" ? 0.8 : 0.3,
  }));
}

/**
 * Business details for Google and AI tools (schema.org), on the home page only.
 * Facts only from src/lib/legal.ts and the price on the home page. No reviews, ratings or founding year are made up.
 */
export function homeStructuredData() {
  const org: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: OPERATOR.name ?? SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    email: OPERATOR.email ?? undefined,
    contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: OPERATOR.email ?? undefined, url: `${SITE_URL}/book`, areaServed: "GB", availableLanguage: ["English", "Somali"] },
  };
  if (OPERATOR.address) {
    const m = OPERATOR.address.match(/^(.*),\s*([^,]+),\s*([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})$/i);
    org.address = m
      ? { "@type": "PostalAddress", streetAddress: m[1], addressLocality: m[2], postalCode: m[3], addressCountry: "GB" }
      : { "@type": "PostalAddress", streetAddress: OPERATOR.address, addressCountry: "GB" };
  }
  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, url: SITE_URL, inLanguage: ["en-GB", "so"], publisher: { "@id": `${SITE_URL}/#organization` } },
      {
        "@type": "WebApplication",
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_SUMMARY,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any (works in a web browser)",
        inLanguage: ["en-GB", "so"],
        publisher: { "@id": `${SITE_URL}/#organization` },
        offers: [
          { "@type": "Offer", name: "Open a group (odayga)", price: "10.00", priceCurrency: "GBP" },
          { "@type": "Offer", name: "Member, after the first free month", price: "1.00", priceCurrency: "GBP", priceSpecification: { "@type": "UnitPriceSpecification", price: "1.00", priceCurrency: "GBP", unitText: "MONTH" } },
        ],
      },
    ],
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so it cannot close the tag. */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
