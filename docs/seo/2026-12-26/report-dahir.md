# qaaraanpay.com: SEO, AEO and GEO check (26 Dec 2026)

Read-only. **Nothing was changed on the site.** Live check with `check_site.py` (FIX 4, NOTE 6, ok 2) and my own reading
of every public page. Tags: seen / inferred / unknown.

## Top fixes, in order

1. **Every page says `noindex, nofollow`** (seen, all 6 public pages and vercel.app). Google is told not to list the
   site at all. Set in `src/app/layout.tsx` while testing. Launch blocker.
2. **No sitemap.xml** (seen, 404) and **no robots.txt** (seen, 404). Google has no list of pages.
3. **The old address qaaraan-pay.vercel.app shows the same site** (seen, 200, no redirect). Google may treat it as a
   copy. It should send people to www.qaaraanpay.com.
4. **No canonical tag** on any page (seen): nothing says www.qaaraanpay.com is the main address.
5. **Every page has the same description** (seen): "Save together. Everyone in the group sees every payment in and out."
   About, Privacy and Terms need their own.
6. **Home page title is just "Qaaraan Pay"** (seen, 11 characters). It should say what it is.
7. **No schema** (seen): nothing tells Google or AI tools the business name, website, contact, what the app does and its price.
8. **No share picture or Open Graph tags** (seen): links shared on WhatsApp or Facebook show no picture or summary.
9. **Answers missing for common questions** (inferred, `buying-questions.md`): what qaaraan is, is it a bank,
   which banks, how much it costs (as a question), Somali app.
10. llms.txt: none (seen). Optional, last; Google does not use it.

## Good already (seen)

- One clear H1 on every page; headings in order; no images without alt text.
- Home starts with a clear summary under the H1, has a price section and a "Common questions" section.
- qaaraanpay.com sends to www.qaaraanpay.com (301), and the .net sends to the .com.
- https with a padlock; security headers set.
- Same name, address and phone in the footer of every page.

## Who does what

| Fix | Who |
|---|---|
| 1-8 and 10: indexing for public pages only, robots.txt, sitemap.xml, vercel.app redirect, canonical, titles and descriptions, schema, share picture, llms.txt | **Claude**, one pull request, after your yes |
| 9: new questions and answers on the home page (English; Somali needs your approval) | **Claude** drafts, **you** approve the words |
| Google Search Console: verify (Cloudflare DNS), submit the sitemap, check the site is in Google's AI features (AI Overviews, AI Mode) | **You click**, Claude guides |
| Bing Webmaster Tools: import from Search Console; feeds Copilot and partly ChatGPT search (inferred) | **You click** |
| Facts for the schema: business name (Midnimo or a new company), year started | **You** tell me |

## Open questions for you

1. List the site on Google now, with the orange "Test version" banner and "Nothing is charged now", or after test mode is off?
2. English only for Google for now? (Somali uses the same addresses, so Google sees English.)
3. The business name and year for the schema.
4. Somali words people type when searching for a group collection.

## Notes

- http:// (without s) did not answer from my test machine (unknown: probably my network, not the site).
- Pages are sent with "no-store" caching (seen). Fine for signed-in pages; public pages could be cached for speed. Small, later.
- Not checked: speed (PageSpeed) and mentions on other sites; a new site has none yet.
