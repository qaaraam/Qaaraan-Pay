import type { MetadataRoute } from "next";
import { robotsFor, searchVisible } from "@/lib/seo";

// Rules for search engines and AI tools. Hidden (Disallow: /) until searchVisible() allows it: see src/lib/seo.ts.
export default async function robots(): Promise<MetadataRoute.Robots> {
  return robotsFor(await searchVisible());
}
