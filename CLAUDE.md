# Qaaraan Pay (group savings app)

Project memory. Read this first. Last updated: 12 December 2026.

## The idea
A group saves money together for one agreed purpose. People register in an app, join their group, and everyone sees the same statement: money in, money out, the balance and the goal. This is its own repository: https://github.com/qaaraam/Qaaraan-Pay (private). `README.md` is the short map; this file holds the detail.

## Status
Its own project since 13 Dec 2026. Clickable demo finished. The user is showing it to a friend or colleague to decide whether to continue and what to add. **Do not build the real version until the user says so, and give the costs first.**

## Where things are
- Demo link (private to the user until they share it): https://claude.ai/artifact/Aawx5xGk1EZ9BJz6idWvnU
- Artifact slug: `4d9fa805-9964-48e4-bcc1-6a3f2f4660e9` (update this one; do not create a new one)
- `demo/index.html`: the demo, one self-contained file
- `demo/index-v1-backup.html`: before the grouped spending view
- First research: `research-2026-12-10.html` / `.pdf` (US and UK)
- Local preview: open `demo/index.html` in a browser

## Decided by the user
- Country: UK.
- Members see each other's **names and amounts** (not codes only). They agree to this when they register.
- Keep the grouped "What did we spend money on?" view.
- If a group has staff payments, show names and pay. (Claude advised getting staff agreement first.)
- The user's own bank statement was only an example. Keep real bank data out of the demo and these files.

## Proposed design, shown in the demo
- The app never holds or moves money. Members pay from their own bank app into the group's account.
- Two roles: the treasurer adds statements and corrects labels; members only look.
- Each member has a payment code (such as AM01) to use as the bank reference.
- Dates and amounts come from the bank and cannot be edited. Corrections are visible to everyone.
- If the app and bank balances differ, everyone sees a warning.
- Normal code does the sums; AI only writes the words and suggests matches.
- Start with CSV statement upload. Add a live bank connection only if a real group uses the app.

## What the demo does not do
No real accounts, shared data, AI or bank connection. Everything resets on reload. Spending groups come from keyword rules. Adding your own CSV mixes it with the sample payments. Receipt photos and copy buttons are untested. The Somali summary needs a fluent speaker's check.

## Bank connection research (12 December 2026, public pages only)
- An ordinary app cannot connect directly to UK banks. It needs FCA registration, or to be the FCA-registered **agent** of a licensed company.
- Yapily: clearest agent rules; price on request. Ask first, with TrueLayer.
- TrueLayer: agent route with checks, a fee and insurance.
- Plaid: agent route needs the "Scale" plan and later your own registration (2020 page).
- GoCardless: a blog says new sign-ups are closed; not confirmed.
- Own FCA registration: about £1,130 application fee (one consultancy's figure) plus insurance.
- **Not confirmed:** whether each company supports club or charity accounts and allows showing the data to all members. No company has been contacted.
- **Not confirmed:** that CSV upload avoids the FCA agent rule. Check with the FCA before launch.

## Questions for the friend and the first group
1. Would you use this? What is missing or confusing?
2. Are you happy for others to see your name and what you pay?
3. What would the group save for, and how much?
4. Who would be treasurer, and which bank?
5. Is a weekly statement upload enough, or must it update by itself?

## Next steps
1. Collect the friend's feedback and add it below.
2. Agree what to add or remove.
3. Give costs for the real version: logins, shared secure database, hosting, AI.
4. Build only after the user's go-ahead.

## Feedback
None yet.

## Change log
- 12 Dec 2026: Built and published the demo.
- 12 Dec 2026: Replaced the spending paragraph with groups, totals and bars.
- 12 Dec 2026: Created this file.
- 12 Dec 2026: Moved from `Documents/xildhiban/group-savings-demo` into Midnimo OS.
- 13 Dec 2026: Moved into its own repository, Qaaraan-Pay (`Documents/Qaaraan-Pay`).
