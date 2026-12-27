import { describe, expect, it } from "vitest";
import { homeStructuredData, isMainHost, jsonLd, PUBLIC_PAGES, robotsFor, sitemapEntries, SITE_URL } from "@/lib/seo";

describe("search engines", () => {
  it("lists only the main address, never vercel.app or previews", () => {
    expect(isMainHost("www.qaaraanpay.com")).toBe(true);
    expect(isMainHost("WWW.QAARAANPAY.COM:443")).toBe(true);
    expect(isMainHost("qaaraan-pay.vercel.app")).toBe(false);
    expect(isMainHost("qaaraan-pay-git-branch.vercel.app")).toBe(false);
    expect(isMainHost("localhost:3400")).toBe(false);
    expect(isMainHost(null)).toBe(false);
  });

  it("hides everything while search is off", () => {
    expect(robotsFor(false)).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("allows the public pages and blocks the private ones when on", () => {
    const r = robotsFor(true);
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    const rules = r.rules as { allow: string; disallow: string[] };
    expect(rules.allow).toBe("/");
    for (const p of ["/account", "/groups", "/staff", "/join", "/api"]) expect(rules.disallow).toContain(p);
    for (const p of Object.keys(PUBLIC_PAGES)) expect(rules.disallow.some((d) => p !== "/" && p.startsWith(d))).toBe(false);
  });

  it("puts only the public pages in the sitemap, on www", () => {
    const urls = sitemapEntries(new Date("2026-12-22")).map((e) => e.url);
    expect(urls).toEqual(["https://www.qaaraanpay.com", "https://www.qaaraanpay.com/about", "https://www.qaaraanpay.com/help", "https://www.qaaraanpay.com/book", "https://www.qaaraanpay.com/privacy", "https://www.qaaraanpay.com/terms"]);
  });

  it("keeps page titles and descriptions to a length Google shows", () => {
    for (const page of Object.values(PUBLIC_PAGES)) {
      expect(page.title.length).toBeLessThanOrEqual(60);
      expect(page.description.length).toBeGreaterThan(50);
      expect(page.description.length).toBeLessThanOrEqual(160);
    }
  });

  it("business details have the contact facts and no made-up ratings", () => {
    const text = jsonLd(homeStructuredData());
    expect(text).toContain("support@qaaraanpay.com");
    expect(text).toContain("MK16 9PY");
    expect(text).not.toMatch(/aggregateRating|review|foundingDate/i);
    expect(jsonLd({ x: "</script>" })).not.toContain("</script>");
    expect(() => JSON.parse(text)).not.toThrow();
  });
});
