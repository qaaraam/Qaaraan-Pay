import type { MetadataRoute } from "next";
import { LEGAL_UPDATED } from "@/lib/legal";
import { sitemapEntries } from "@/lib/seo";

// The public pages for Google and Bing, at /sitemap.xml. The date is when the policy and terms last changed.
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(new Date(`${LEGAL_UPDATED} 12:00 UTC`));
}
