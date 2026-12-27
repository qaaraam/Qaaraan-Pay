# Qaaraan Pay (group savings app)

Project memory. Read this first. Last updated: 26 December 2026.

**The full app is planned in `PLAN.md` (roles, fees, privacy, technology, phases, costs). Read it before any build work.**

## The idea
A group saves money together for one agreed purpose. People register in an app, join their group, and everyone sees the same statement: money in, money out, the balance and the goal. This is its own repository: https://github.com/qaaraam/Qaaraan-Pay (private). `README.md` is the short map; this file holds the detail.

## Status
Its own project since 13 Dec 2026. Dahir approved `PLAN.md` on 13 Dec. **Phases 1 to 5 are built** (base, groups, money, payments, chat) and most of phase 6. **Pay for nothing without live costs and his go.** He wants simple logic questions decided without asking him, and listed in `PLAN.md` or below.

**Where it stands on 26 Dec 2026:**
- Live at **https://www.qaaraanpay.com** (qaaraanpay.com and .net redirect to www; DNS in Cloudflare). The old qaaraan-pay.vercel.app still works but is hidden from Google.
- **Test mode is off** (`QP_SKIP_EMAIL_VERIFICATION` removed): new people confirm their email. Resend email works (`RESEND_API_KEY`, `EMAIL_FROM` set). Google may list the public pages (`searchEnginesAllowed: true`).
- Dahir is **super admin** on the live site and has two-step login on. The group head must use two-step login (email code).
- **Payments still off** (no Stripe keys), so the home price section says "Our fees are not switched on yet, so nothing is charged now."
- **Somali:** every screen is now in Somali. The 230 lines that were still English were drafted and switched on 26 Dec at Dahir's word ("approve, then we correct later"); his corrections go in as they come.
- Reports, the **staff dashboard guide** and the **How to use guide** (PDF with pictures, for heads and members) are in `docs/reports/2026-12-26/`.
- **Still to do:** Stripe (test cards, then live), ICO number and business name in `legal.ts`, support@ and info@ mail routing, Dahir's corrections to the Somali drafts, Google Search Console (Dahir's colleague has the guide), a short explainer video later (reuse the guide's pictures), the phone app as a progressive web app (plan in `docs/reports/2026-12-26/Qaaraan-Pay-phone-app-plan.pdf`; Parts 1 and 2 built; Part 2 needs the two VAPID keys in Vercel), check `QP_MASTER_KEY` is backed up.

## How Dahir works (read this first)
- He talks by voice in plain English, often with a voice assistant alongside. "Qaran Bay", "Karan Bay" and similar mean Qaaraan Pay. Reply short and plain, with numbered steps and the exact button names.
- He doesn't use code. Commands for him go in their own copyable blocks; he runs them in **PowerShell** on his Windows laptop, project folder `C:\Users\home\Documents\Qaaraan-Pay` (`git pull` there brings GitHub's changes down).
- After each piece of work: offer a pull request, give the link and the two merge steps (Merge pull request, Confirm merge), then offer to watch it. He usually merges straight away.
- He wants a small report when work is finished, as a **PDF made from HTML**, kept in `docs/reports/<date>/` (see "Reports and PDFs").
- Guides for people use pictures from a test copy of the app with made-up names, never real data.
- Never ask him to paste secrets (database address, keys) into chat.

## How to run it on this computer
1. `npm install` (first time only).
2. `npm run db`: starts the local PostgreSQL 17 database (port 5433, data in `.pgdata/`). Leave it running.
3. `npx prisma migrate dev`: creates or updates the tables.
4. Dev server: the `qaaraan-pay` entry in `MIDNIMO-AI-OS/.claude/launch.json`, on **port 3400** (3000 is n8n). It must run with `NODE_OPTIONS=--use-system-ca`, or the leaked-password check fails and sign-up says "Failed to check password".
5. Emails are not sent yet. In development each one is saved in `.dev-mail/` (confirm-email and reset links).
6. First super admin: create an account in the app, confirm the email, then `npm run make-super-admin -- you@example.com`. Then switch on two-step login. While test mode is on, the email needs no confirming. For the live site, set `DATABASE_URL` (from Vercel) and `QP_SKIP_EMAIL_VERIFICATION=1` in the terminal first; they win over `.env`.
7. Checks: `npm test` (16 tests, uses the separate `qaaraan_pay_test` database), `npm run lint`, `npm run typecheck`, `npx next build`.

Online (Vercel + Prisma Postgres): Vercel runs `npm run vercel-build`. It needs `DATABASE_URL` (from Prisma Postgres), `BETTER_AUTH_SECRET` (a new random key, never the local one) and `BETTER_AUTH_URL` (the site address). Real emails need an email service first (Resend planned). **Test mode:** `QP_SKIP_EMAIL_VERIFICATION=1` in Vercel lets people sign up without confirming their email and shows an orange "Test version" banner. Dahir chose this on 13 Dec for testing with friends. **Remove it before real users join**, after Resend is set up. `/api/health` shows yes/no for each setting, never values.

`.env` holds the database password and the login secret. It is git-ignored; never print or commit it. `.env.example` lists the names only.

## Phase 1: what is built
- Next.js 16 (App Router, TypeScript, Tailwind), PostgreSQL 17 via Prisma 7, Better Auth 1.7.
- Sign-up with email confirmation; sign-in; forgot and reset password (30-minute link, signs out everywhere); change password.
- Passwords: 10 to 128 characters, checked against known leaked passwords (only 5 characters of a hash leave the server).
- Two-step login: a 6-digit code **by email** (the easy way, since 26 Dec 2026) or an authenticator app (QR code or typed key, 10 backup codes). Lockout after 5 wrong codes for 15 minutes. "Trust this phone for 30 days" at sign-in. **Required for the odayga and for all staff** (since 26 Dec 2026); optional for members.
- Roles: Super admin, Admin, Support, User, and roles the super admin makes (`src/lib/roles.ts`; see "Staff dashboard").
- Staff screens: see "Staff dashboard". Group and member names for the super admin only; no other group data. No "log in as" (impersonation), on purpose.
- Access log: every sign-up, sign-in, failed sign-in, two-step change, password change, lock, role change and staff view. The database itself refuses any change or delete to it.
- Rate limits on sign-in, sign-up, reset and codes. Security headers. Locked accounts cannot get a session.

## Phase 2: what is built
- Open a group (`/groups/new`): name, purpose, optional goal. One group per odayga (the database refuses a second). The £10 is not charged yet (phase 4).
- Group page (`/groups/<id>`): goal, members, free-until date (one month from opening); the odayga edits details, makes or switches off the invite link, removes members with a reason, hands the group over.
- Invite link (`/join/<token>`): **for one person since 26 Dec 2026, see "Personal invites"**; 14 days; carries people through sign-up or sign-in and back; they must tick that the group may see their name and payments.
- Encryption (`src/lib/crypto.ts`): each group has its own AES-256-GCM key, locked by `QP_MASTER_KEY` (server setting, never in the database). Name, purpose, goal, members' names, removal reasons and invite links are stored encrypted. Only a hash of each invite link is used to look it up.
- **Test mode without `QP_MASTER_KEY`:** group keys are locked with a key made from `BETTER_AUTH_SECRET` and marked `test:`. Changing that secret makes those test groups unreadable. Switching test mode off no longer does (fixed 26 Dec 2026): they still open, and each is moved to `QP_MASTER_KEY` the first time it is opened after that. Real use needs `QP_MASTER_KEY` (Vercel kept reporting it missing on 13 Dec).
- **`QP_MASTER_KEY` must be backed up somewhere safe (a password manager). If it is lost, every group's data is lost.** Vercel needs its own key, made once and never changed.
- Access log: group opened, edited, viewed (at most once per half hour per person), invite made or switched off, joined, rejoined, left, removed, handed over. No names in the log.

## Phase 3: what is built
- **Proof of payment:** a member sends the amount, the date and a photo or PDF (photos shrunk on the phone to at most 2000 px, which also strips location data; 4 MB limit because Vercel refuses bigger uploads). The file's real type is checked from its bytes. The file is stored encrypted in the database; only the sender and the odayga can open it (`/groups/<id>/proof/<proofId>`, never cached).
- **The odayga decides:** Accept puts it in the statement; Reject needs a reason of 5+ characters that the member sees.
- **Bank statements (CSV):** columns found by name (Date, Description, Amount or Paid in/Paid out, Balance); UK date and money formats; unreadable lines are reported, never guessed. Each line has a fingerprint, so the same file twice adds nothing. Money-in lines match an accepted proof with the same amount within 3 days. A member's reference (QP + 6 characters) in the description links the line to them. The first statement adds the opening balance.
- **What everyone sees:** balance, money in, money out, progress to the goal, every line with who paid and the running balance. If the bank's balance and the bank lines in the app differ, a red warning shows to everyone.
- **Corrections:** only the odayga, only who paid (money in from a statement) and the description; dates and amounts never. Every change is listed under the line for everyone, with who and when.
- All amounts, descriptions, notes, reasons and files are encrypted with the group key. Sums are done in whole pence in code, never by AI.

## Phase 4: what is built (payments)
- **Off unless `STRIPE_SECRET_KEY` is set:** then everything is free and nothing about payments shows. Use test keys (`sk_test_`) until launch.
- **Odayga £10 once** (Stripe Checkout). Until it is paid, the odayga can fill in the group but cannot invite, and invite links do not work. The free month starts the day the £10 is paid.
- **Members £1 a month** (Stripe Checkout, subscription). Free until the group's free month ends; someone who joins later pays from the day they join. Setting it up early takes nothing until the free time ends (a Stripe trial).
- **7 days' grace**, then the member is paused: they see only a page asking them to pay. Their records stay in the group. The odayga never pays monthly.
- **Change card or stop paying:** Stripe's own customer page. Card details never touch the app.
- **How the app learns about payments:** when the person returns from Stripe, the app asks Stripe to confirm the session belongs to them; and Stripe's webhook (`/api/stripe/webhook`, signed with `STRIPE_WEBHOOK_SECRET`) reports renewals, failed cards and cancellations. Each Stripe event is handled once.
- **Vercel settings for payments:** `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Webhook events to choose in Stripe: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`.

## Phase 5: what is built (chat and staff)
- **Group chat** (`/groups/<id>/chat`): one per group, for active members only (a paused member cannot read it). Text is encrypted with the group key. Up to 1,000 characters; at most 20 messages a minute per person. The page checks for new messages every 10 seconds while it is open. The group page shows how many are new.
- **No editing.** The sender can delete their own message; the odayga can remove any. The place stays with "Deleted by the sender" or "Removed by the odayga", and the text itself is wiped. Deletions are in the access log; ordinary messages are not.
- **Staff screens** now show each account's payment status (odayga £10 paid or not; how many groups a member is in and paying in; whether they have a Stripe customer) from `src/lib/staff-billing.ts`, which reads only billing columns, never group names, members, money, proof or chat. A test checks that.

## Phase 6, step 1: emails (built 13 Dec 2026)
- `src/lib/email.ts` sends through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set. Without them: files in `.dev-mail/` on this computer; live in test mode, skipped.
- `src/lib/notices.ts`: proof waiting (to the odayga), proof accepted or not (to the member), payment failed (Stripe `invoice.payment_failed`), and the daily run: free time ends in 3 days, payment due, paused, new chat messages.
- Daily run: `/api/cron/daily`, called by Vercel at 09:00 UTC (`vercel.json`). Needs `CRON_SECRET` in Vercel; without it the address refuses everyone.
- `email_sent` table: each reminder goes once per person, kind and key. A failed send frees the record so the next run tries again.
- Account page: switch for the daily chat email.
- Tests: `tests/notices.test.ts` (Resend stood in by a fake; checks that no group data is in any email).

## Phase 6, step 3: data rights (built 13 Dec 2026)
- `src/lib/data-rights.ts`. Download: `/account/data` (JSON of the person's own data only; proof photos not included). Close: `/account/close`, then `/closed`.
- Tests: `tests/data-rights.test.ts`.

## Phase 6, step 5: Somali language switch (built 13 Dec 2026)
- Every member and odayga screen reads its text from `src/i18n/en.ts`; the Somali is in `src/i18n/so.ts` (same keys). Server error messages stay in English in `src/lib` and are translated at the edge by `src/i18n/server-messages.ts`, keyed by the exact English text.
- **Adding or changing text:** add the key to `en.ts` and `so.ts` (the test `tests/i18n.test.ts` fails if Somali is missing or its {blanks} differ). A new `GroupError("...")` needs a Somali line in `server-messages.ts` (the same test checks).
- **Somali approved by Dahir on 13 Dec 2026** ("Somali is fine, turn it on") and switched on live. Review page and PDF: https://claude.ai/artifact/VbFQwYXo72fcY42vsBE8pQ, `docs/somali-review/`. Any new or changed Somali line needs his approval again. To hide Somali without a code change: Vercel `QP_SOMALI=0`, then redeploy.
- The choice is saved in the `qp_lang` cookie for a year. `<html lang>` follows it.
- Still English only: privacy and terms pages (a Somali note says so), emails, staff screens, bank CSV line problems.
- Somali rules: read `MIDNIMO-AI-OS/references/somali-rules.md` before changing any Somali. Dahir's corrections become rules there.

## Phase 6, step 4: privacy policy and terms (built 13 Dec 2026)
- Pages `/privacy` and `/terms`, a footer on every page, a box on sign-up, a privacy link on the join page.
- `src/lib/legal.ts`: business name, address, contact email and ICO number are still empty (Dahir decides). Until they are filled, both pages show a Draft notice and orange "to be added" marks; `/api/health` shows `legalDetailsReady: false`.
- Sign-up is refused on the server unless the form sends the current `TERMS_VERSION`; the version agreed is stored on the user (`termsVersion`). Change `TERMS_VERSION` and `LEGAL_UPDATED` whenever the terms change.

## Logic Claude decided for the policy and terms (change any of these)
- 18 or over only.
- £10 refund in full if asked within 14 days and nobody has joined yet. £1 a month stops at the end of the paid month; no part refunds.
- Price or terms changes: 30 days' notice.
- Liability capped at the fees paid in the last 12 months (not for death, injury from negligence, or fraud; consumer rights kept).
- England and Wales law; Scotland and Northern Ireland residents can use their own courts.
- Fee records kept 6 years (UK tax law). Data outside the UK covered by the safeguards UK law requires.
- Before launch, check: which countries Vercel and Prisma store data in (choose UK or EU regions if possible), and a solicitor check if Dahir wants one.

## Logic Claude decided for data rights (change any of these)
- Closing needs the password and typing CLOSE.
- Staff can't close their own account (the super admin changes their role first). An odayga with members must hand over first. An odayga alone in their group: the group is deleted with the account.
- On closing: Stripe £1 a month cancelled; goodbye email sent; name, email, password, two-step login and sessions removed; account kept as a locked "Closed account" row so old records still point somewhere.
- In the group: name becomes "Former member"; chat text wiped ("Deleted by the sender"); waiting proofs deleted; decided proofs keep date, amount and decision but lose photo, file name and note; statement lines stay, so totals don't change.
- The download leaves out other members' details, passwords, tokens and proof photos.

## Logic Claude decided for emails (change any of these)
- Emails never carry group data: no group name, amounts, reasons, names or message text. Only "something happened" and a link. Reason: emails sit unencrypted in inboxes.
- Sign-in emails (confirm, reset) stop the action if they fail. Notices never stop the action.
- Chat email: at most one a day per group, only when there are unread messages from others. On by default; the person can switch it off. Paused members get none.
- Payment reminders only when payments are on, and never to the odayga.
- The "free time ends" reminder is skipped if the member already set up the £1 a month.

## Logic Claude decided in phase 5 (change any of these)
- Chat is plain text only: no photos or files, so proof stays in the proof flow.
- Not built: push notifications or emails for new messages (they need the email service or the phone app).

## Logic Claude decided in phase 4 (change any of these)
- A card payment that is late (Stripe "past due") still counts until the paid month ends, then the 7 days' grace starts.
- A member who leaves and rejoins keeps the time they already paid for.
- Groups opened while payments were off will be asked for the £10 once payments are switched on (test groups only).
- Not built yet: reminder emails (they need the email service), refunds (done by staff in Stripe), and payment status on the staff screens.

## Logic Claude decided in phase 3 (change any of these)
- Proof files: only the sender and the odayga can open them, because receipts can show bank details. Other members see the payment, not the file.
- A proof accepted after the bank line arrived joins that line instead of adding the money again.
- The bank check only compares lines that came from the bank, so proofs still on their way do not trigger the warning.
- Money out has no payer; a payment that came with a proof keeps its payer.

## Logic Claude decided in phase 2 (change any of these)
- The new odayga in a hand-over must not run another group (two-step login is no longer required for this, since 23 Dec 2026).
- A removed member cannot rejoin with a link. A member who left can.
- The odayga cannot leave; they hand the group over first.
- The invite page shows the group name and the odayga's name before joining, but only to the person invited, signed in with that email (26 Dec 2026).
- Members can be in several groups; the account page lists them.

## Logic Claude decided in phase 1 (change any of these)
- Staff open the staff screens; two-step login is required again (Dahir, 26 Dec 2026; it was optional from 23 to 26 Dec).
- Admins lock users; only the super admin locks staff or changes roles; nobody changes their own role or locks themselves; the super admin role is given only by the command-line script.
- Locking needs a written reason (kept in the access log) and signs the person out everywhere. A role change also signs them out.
- Support can see accounts but cannot lock or read the access log.
- Failed sign-ins are logged without the email address typed.
- Sessions last 7 days; sensitive changes need a sign-in from the last 15 minutes.
- Anyone without staff rights who opens `/staff` gets "not found", so the screens are not advertised.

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
1. Dahir tries phase 1 (sign up, two-step login, staff screens) and says what to change.
2. Phase 2: groups, the odayga, invite links, members joining.
3. Collect the friend's and first group's feedback and add it below.
4. Before going online: live costs for hosting, the database, email and Stripe, and Dahir's go.

## Feedback
None yet.

## Logic Claude decided for statements and asking to pay, 23 Dec 2026 (change any of these)
- PDF and photo statements are read in the browser (`statement-reader.ts`, `src/lib/bank-text.ts`; pdf.js and Tesseract copied to `public/reader` by `scripts/copy-reader.mjs`). No AI, no cost, and the file itself is never sent or stored. The odayga checks and can correct the lines, then they go in as CSV lines.
- The same date and amount from a different kind of file (CSV, PDF, photo) counts as the same payment.
- Money in and Money out leave out the opening balance. The opening balance is set by the first file that shows a balance, and moves back if an earlier statement is added later.
- "Ask members to pay" (`src/lib/asks.ts`, table `payment_ask`): same amount for each person, to everyone or to chosen members, optional date. A request to chosen members is seen only by them and the odayga; they are not told who else was asked. A request only, never counted as money. No email is sent. It does not track who has paid it.

- Each bank statement is kept apart (`src/lib/statements.ts`, table `statement_line`). Its dates are those of its first and last payment, not the period printed on the paper. Everyone in the group can open each one. The same period added again shows once (the latest). One PDF at a time; photos chosen together are one statement.
- Monthly PDF reports (`?view=report`, `src/lib/report.ts`, `report-pdf.ts`, `spending.ts`, route `/groups/<id>/report/<month or statement id>`): one for each bank statement and one for each calendar month, because bank statements often run mid-month. Any active member can open or share one. It shows start and end balance, money in, money out, the difference and each payment out, in groups chosen by keywords. **Who paid in is left out**, because a report can leave the group. Made when asked for, never stored. Built with `pdf-lib` (free); its font has Latin letters only, others print as "?".
- When the bank and the app differ, the warning (`bank-warning.tsx`) names the reason: a gap between two statements, or one statement that does not add up by itself. Home's balance then follows the bank's latest balance; the monthly chart still uses the app's lines.
- The odayga can remove a statement added by mistake (`removeStatement`). Payments only on that statement are deleted; payments on another statement stay; proofs and recorded money out go back to "not on a bank statement yet"; the opening balance is worked out again. Everyone sees a line saying it was removed and when.
- Lines read from a PDF or photo that do not add up to the bank's balance can be saved only after ticking a box.
- **Pictures are not accepted as bank statements** (Dahir, 23 Dec 2026): only PDF, Excel and CSV, one file at a time. Proof of payment still takes a photo or PDF. The picture reading stays for PDFs whose pages are only scanned pictures (`src/lib/photo-clean.ts`, `statement-reader.ts`): each page is evened out, made level and turned upright, then read up to 5 times prepared in different ways, stopping as soon as the payments add up to the bank's balance. `bestOf` in `bank-text.ts` puts readings together, and only uses lines that were read and that add up between two bank balances.
- Excel (`src/lib/excel.ts`, package `read-excel-file`, free): turned into CSV in the browser, then goes in like a CSV with no check screen. The sheet with the most payments is used. Old `.xls` files and files with a password are refused with a message.

## Safety fixes (built 26 Dec 2026, Dahir: "Yes, do all of them")
- **£1 a month stops** at Stripe when a member leaves, is removed or becomes the odayga (`stopMonthly` in `billing.ts`), before our own change; if Stripe does not answer, nothing changes. A paused member can leave from the paused page. A payment finished after leaving is cancelled too.
- **Undo a proof** accepted by mistake (`undoProof` in `money.ts`): odayga only, until the bank shows the payment. The line stays at £0.00 for everyone to see and the proof goes back to waiting.
- **New head when the odayga cannot be reached** (`startHeadChange`, `stopHeadChange`, `finishHeadChange` in `staff-groups.ts`; `Group.newHeadId`, `newHeadFrom`): staff open the group, choose a member by payment reference and give a reason. Both are emailed and the group sees it on Home. The odayga has 7 days to press "I am still the odayga"; then staff press Finish.
- **All staff need two-step login** (`requireStaff` in `dal.ts`): without it every staff page and action sends them to Account, Security.
- Tests: `tests/safety-fixes.test.ts`.

## Logic Claude decided for the safety fixes, 26 Dec 2026 (change any of these)
- Only the super admin can change a group head. The permission "Change the group head" can be ticked for an own role. Nobody can make themselves the head.
- 7 days, and the odayga can stop it without two-step login. Members ask by email with the group code and their reference (shown under Members).
- After any hand-over the old odayga becomes a member and gets the usual 7 days to set up the £1.
- New Somali lines (`undo.*`, `head.*`, two server messages) are drafts (approve-then-correct). Terms wording updated.
- Not approved, so not built: deputy head, second yes for money out, approving new members, hagbad groups.

## Phone app, part 1 (built 26 Dec 2026)
- Qaaraan Pay installs on phones as a progressive web app (no App Store). `src/app/manifest.ts` (name, icons, opens at `/start`), icons from `scripts/make-app-icons.mjs` (`public/icons/`, `src/app/apple-icon.png`), `appleWebApp` in `layout.tsx`.
- `public/sw.js`: a service worker that stores nothing (no page, money or chat on the phone). Push notifications (part 2) will go here.
- `src/components/install-app.tsx`: a slim bar at the top of every page on phones, "Qaaraan Pay app" with **Install** (Android: the browser's own install box) or **Show me how** (iPhone: 5 steps for older Safari (a row of buttons at the bottom, e.g. many iPhone 14 Pro Max) and newer Safari (only the address), with drawn pictures of Safari from `src/components/install-pictures.tsx`: tap the address at the bottom, Share or ⋯ then Share, Add to Home Screen or View More, Add, open and sign in once more). The × hides it for 30 days. "Get the Qaaraan Pay app" card on the Account page for later. Nothing shows on computers or when opened from the home screen.
- Claude decided: the app opens at the Account page (staff: the staff home); the banner shows on public and signed-in pages; iPhone button names stay in English in the steps (the phone shows its own language).

## Staff dashboard (rebuilt 26 Dec 2026)
- Dahir asked for: clear and separate dashboards for each role, a home page with every action, money pages, group controls, his own roles, and screens that fit every size. **Staff screens and the group app must never look alike**: staff is white with an icon menu (`src/app/staff/staff-shell.tsx`, on phones and tablets a white bottom bar with Home, Groups, Accounts, Money and Log, and the rest behind Menu) and never shows anyone's groups; the group app is navy. Each role has its own title and colour.
- After sign-in everyone goes to `/start`: staff to `/staff`, others to `/account`. Group Home says "Group head dashboard" or "Member dashboard".
- Pages: Home, Money, Groups (and one group), Accounts, Staff and roles, Access log, Send a notice, Feedback. Shared pieces in `parts.tsx`, `group-rows.tsx`, `icons.tsx`.
- **Permissions** are in `src/lib/roles.ts`. Check a signed-in person with `allowed(viewer, ...)`, never `can(viewer.role, ...)`. Roles the super admin makes are in the table `staff_role` (`User.platformRole = CUSTOM`), read fresh on each page. `staff.manage` can never be ticked.
- **Groups for staff** (`src/lib/staff-groups.ts`): a group is a code (`G` + 6 characters, also shown to the odayga under Group details) and its head's email; a member is their payment reference. No savings, proofs or chat; a test checks that no encrypted field is read. **Names** (Dahir, 26 Dec 2026: "yes, names only"): `src/lib/staff-names.ts` opens group and member names for staff with `groups.names` (super admin only unless ticked for an own role), who can search by them. The privacy page, the About page and a note above every group's members say so.
- **Suspend, remove, bring back**, for a group or one member, always with a reason. Nothing is deleted. `staffStop` in `groups.ts` closes the group in `loadGroup`, invites, checkout and reminder emails. Suspending a whole group pauses its members' £1 at Stripe; suspending one member does not (see below); remove cancels it.
- **Accounts:** filters for every role, group heads, members and locked (`listAccounts`). **Delete** (`deleteAccount` in `staff.ts`, permission `accounts.delete`, super admin only unless ticked for an own role) does the same as closing your own account (`eraseAccount` in `data-rights.ts`).
- **Money** (`src/lib/staff-money.ts`, table `fee_payment`): each £10 and £1 really paid to Qaaraan Pay, written down from Stripe once. Never a group's savings.

## Logic Claude decided for the staff dashboard, 26 Dec 2026 (change any of these)
- Admin: everything except removing groups and giving roles. Support: only looks at groups and accounts, no money page.
- Deleting an account needs a reason and the word DELETE. Staff cannot be deleted until their role is taken away, nor a head whose group has other people in it. A head alone is deleted with their group. If Stripe does not answer, nothing is deleted. Closed accounts are not listed.
- Home has no explaining texts and no list of what the role can do (Dahir did not want them). Each member's buttons are behind **Manage**.
- Super admin is still given only by the command on the computer.
- The odayga cannot be suspended as a member: suspend the group instead. A person staff removed cannot use an invite link.
- The odayga sees the reason for a suspended group; other members see only that it is suspended. The odayga or member is told by email, with no group data.
- **Dahir, 26 Dec 2026: someone suspended (or locked) is still charged £1 a month until they are removed or their account is closed.** Claude decided: a whole suspended group is still not charged, as its members did nothing wrong; a suspended member sees that the £1 carries on and can still stop it.
- £1 bills that fall due while the whole group is suspended are cancelled, and the member is covered until the next one. After a removal, members set up payment again.
- A removed group still counts as the odayga's one group.
- The staff screens are English only. New lines for members (`stop.*`, `dash.headTitle`, `dash.memberTitle`, `group.code`) have Somali drafts (approve-then-correct).
- Terms and privacy wording updated for this (version 2026-12-26).
- **Open question for Dahir:** should staff see the savings inside groups (today: no)?

## Help and feedback (built 26 Dec 2026)
- `/help` (public, in the sitemap): 34 questions in 7 topics, English and Somali. Order in `src/app/help/topics.ts`, words under `help.*`. **When a rule changes in the app, change its Help answer too.** The answers about joining say an invite is for one person, one email, once: they need the secure invites change live.
- `/account/feedback`: 4 kinds and up to 1,000 characters (`src/lib/feedback.ts`, table `feedback`). Linked from the bottom of the signed-in phone pages, the Account page, the sidebar and Help. Keeps the kind of page, never which group. At most 10 an hour per person.
- `/staff/feedback` (permission `feedback.view`: super admin, admin, support, own roles): New and Done, with the sender's email to answer.
- In the person's data download; deleted when they close their account. Privacy policy says so.
- Removed as testing leftovers: the staff Test email page, and "test version" wording. The orange banner for test mode stays, but shows only if test mode is switched on.
- Claude decided: nobody is told when feedback arrives, so staff must look at the page; people must be signed in to send it (others see the phone and email on Help).

## Phone app, part 2: push notifications (built 26 Dec 2026)
- `src/lib/push.ts` (package `web-push`, free): off unless `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are set in Vercel (made once with `npx web-push generate-vapid-keys`; changing them means everyone turns notifications on again). Table `push_subscription` (one row per phone, with the language it was turned on in), migration `20261226190000_push_notifications`. A phone the push service reports gone (404/410) is deleted. `/api/health` shows `pushKeysSet`.
- `public/sw.js` shows the notice and opens its link when tapped.
- Turning on: `src/components/notifications.tsx` on the Account page ("Notifications on this phone") and a slim reminder on the group's Home (× hides it 30 days); `src/app/account/push-actions.ts` saves or removes the phone. On iPhone only in the app added to the home screen (iOS 16.4+); in Safari it says to add the app first.
- Group head: a chat message from the odayga to Everyone notifies every other active member; a private one notifies only that member (`pushFromOdayga` in `src/lib/chat.ts`). Text: `push.headToGroup` / `push.headToYou`, in the phone's language.
- Staff: `/staff/notice` ("Send a notice" in the staff menu under Manage; permission `notice.send`: super admin, admin, and any role the super admin makes with it ticked), `src/lib/staff-notice.ts`: up to 200 characters to every phone with notifications on, not locked accounts; once every 5 minutes per sender; access log `staff.sent_notice` (count only, not the text).
- `vercel-build` first clears a failed mark for `20261226200000_push_notifications` (a short-lived renamed copy of this migration that failed in a Vercel preview build on 26 Dec 2026, which stops `prisma migrate deploy` with P3009). Harmless when there is nothing to clear; can be removed once a deploy has passed.
- Tests: `tests/push.test.ts` (push services stood in by a fake). A real phone receiving one can only be checked on the live site.

## Logic Claude decided for push notifications, 26 Dec 2026 (change any of these)
- Like emails, a notice from a group never carries the message text, names or amounts (it shows on the lock screen); tapping opens the chat. Staff notices show the text staff wrote.
- Only the group head's messages notify; ordinary members' messages do not. Paused members get none.
- Dahir mentioned a third use on the call; not given yet.

## Search engines (built 26 Dec 2026)
- `src/lib/seo.ts`: the public pages (home, about, privacy, terms), their titles and descriptions, `robots.txt` (`src/app/robots.ts`), `sitemap.xml` (`src/app/sitemap.ts`), the main address `https://www.qaaraanpay.com` (canonical on each public page), business details (schema.org JSON-LD on the home page, facts only from `legal.ts`), and the share picture (`src/app/opengraph-image.tsx`). `public/llms.txt` for AI tools (optional; Google does not use it).
- **Hidden from Google until test mode is off.** The public pages may be listed only when `QP_SKIP_EMAIL_VERIFICATION` is not `1`, `QP_HIDE_FROM_SEARCH` is not `1`, and the page is opened on www.qaaraanpay.com. Until then every page says noindex and robots.txt says `Disallow: /`. `/api/health` shows `searchEnginesAllowed`. qaaraan-pay.vercel.app and preview links are never listed.
- Every other page (sign-in, sign-up, account, groups, staff, join) stays noindex.
- After test mode is off: Dahir verifies the site in Google Search Console (DNS record in Cloudflare), sends `https://www.qaaraanpay.com/sitemap.xml`, then imports it into Bing Webmaster Tools.
- Audit and report: `docs/seo/2026-12-26/` (made with the Midnimo `/seo` skill).

## Logic Claude decided for search engines, 26 Dec 2026 (change any of these)
- Hidden until test mode is off, because the orange "Test version" banner would show on Google. Dahir chose this ("Make the fixes").
- Google gets the English pages only: Somali uses the same addresses.
- The old vercel.app address is not redirected (the Stripe webhook and sign-in may still use it); it is hidden from Google and points to www as the main address instead.
- Four new home page questions (`land.q5` to `land.q8`) are English in `so.ts` until approved.
- No reviews, ratings or founding year in the business details until real ones exist.

## Logic Claude decided for two-step login by email, 26 Dec 2026 (change any of these)
- Dahir chose: required for the group head (odayga) only, code by email (free; Resend), "Trust this phone for 30 days" ticked by default. Members: optional. Staff: required too, since later the same day.
- Without it the odayga can still see the group, but cannot open a group or do any odayga action (invite, edit, money, statements, asks, remove, hand over). A red line on the group page links to Security. The new odayga after a hand-over is asked to switch it on the same way.
- Email codes: 6 digits, work 10 minutes, stored hashed, 5 tries. At most 5 code emails per 10 minutes per internet address. The email says nothing about the group.
- Switching on by email needs the code typed back (proves the email arrives); no password needed to switch on, the password is still needed to switch off.
- Anyone with two-step login on can also use an email code at sign-in, even if they set up the app.
- The Continue (and Switch on) button stays greyed out until all 6 numbers are typed (Dahir, 26 Dec 2026).
- Text message and WhatsApp codes are not built: they cost per message and need an account (Dahir's go first).
- New lines (`code.*`, `twoStep.*`, `group.twoStepNeed`, changed `twoStep.text`) are English in `so.ts` until approved.

## Personal invites (built 26 Dec 2026)
- Dahir: one link that many people can use is not secure. The odayga types a person's name and email; the link works **only for that email, once**, for 14 days. `createInvite`, `readInvite`, `joinGroup`, `openInvites`, `cancelInvite` in `src/lib/groups.ts`; the email is `emailInvite` in `notices.ts`.
- Until the right person is signed in, the invite page shows only a masked email, never the group's or the odayga's name. The invite email and errors say nothing about the group either.
- Name and email are encrypted with the group key and emptied when the invite is used, switched off or expired. Old group links have no email, so they are refused (no migration step needed). Migration `20261226213000_personal_invites` only adds columns, because Vercel preview builds may run migrations.
- **Group isolation:** `tests/isolation.test.ts` builds two groups and tries every read and action on the other one. Add any new group function to its lists.

## Logic Claude decided for personal invites, 26 Dec 2026 (change any of these)
- The app emails the link itself, and the odayga can also share it on WhatsApp. At most 100 invites a day for each group.
- A second invite to the same email stops the first. Someone removed still cannot be invited back. Someone who left needs a new invite.
- The group sees the name on the person's own account, not the name the odayga typed.
- New Somali lines (`inv.*`, `join.*`, `msg.invite*`, `land.f4*`, server messages) are drafts (approve-then-correct).

## Reports and PDFs (Dahir, 26 Dec 2026)
- **Every report or PDF made for Dahir is kept in the project**, never only in the chat: `docs/reports/<date>/`, the PDF plus the HTML it was made from (`html/`), and a short `README.md` listing them. Make PDFs from HTML with `node scripts/make-report-pdf.mjs <input.html> <output.pdf>`.
- So far: `docs/reports/2026-12-26/` (Google search report, sign-in and admin report, Google Search Console guide, How to use guide with pictures). SEO checks: `docs/seo/<date>/`.

## Book a call (built 27 Dec 2026)
- Dahir: remove the phone number and add Cal.com booking like haldoor.co.uk. `/book` (public, in the sitemap): pick a day, a time, then name and email. Linked from the top bar, the phone menu, the footer and Help. Our phone number is nowhere in the app.
- `src/lib/booking.ts` asks Cal.com's public API from our server (no key, no Content Security Policy change). Cal.com emails the video link. The calendar is `OPERATOR.calLink` in `legal.ts`: Qaaraan Pay's own Cal.com account (`qaaraanpay-sg55bb/30min`, given by Dahir 27 Dec 2026). Its hours and the name on its emails are set in Cal.com.
- Tests: `tests/booking.test.ts` (Cal.com stood in by a fake). **Never test against the real bookings address: it books a real call.**
- Claude decided: free times up to 3 months ahead, in the visitor's own time zone; nothing about a booking is stored in the app; the privacy page names Cal.com; Somali lines (`book.*`, `nav.book`) are drafts (approve-then-correct).

## Change log
- 27 Dec 2026: Dahir: a "Book a call" band on the home page, just above Features, like the title band of `/book` (his picture), with the type made a little stronger. Navy card with "Talk to us", the `book.lead` line, three small labels (Free, 30 minutes, Video call) and a **Choose a time** button to `/book` (`.lp-book` in `landing.css`). New lines `land.bookFree`, `land.bookTime`, `land.bookVideo`, `land.bookBtn`; Somali drafts (approve-then-correct). 221 tests pass; tried on iPhone 13 and a 1366-wide laptop in English and Somali.
- 27 Dec 2026: Dahir: phone number removed everywhere (site, Google details, friends' test guide PDF) and "Book a call" added with Cal.com. See "Book a call". 221 tests pass.
- 26 Dec 2026: The live build failed after pull requests 28 and 29 were merged one after the other: a new test from 28 (`tests/staff-delete.test.ts`) still called `createInvite` without the person that 29 made required. Fixed in the test; 216 tests pass. The live site kept running the version from 28 until the fix.
- 26 Dec 2026: Dahir: an invite must work for one person and one email only, and no group may see another. See "Personal invites". No leak between groups was found. How to use guide updated. Report: `docs/reports/2026-12-26/Qaaraan-Pay-personal-invites.pdf`. 206 tests pass.
- 26 Dec 2026: Dahir: push notifications work on his and a friend's older and newer iPhones. The phone PDF (`Qaaraan-Pay-put-it-on-your-phone.pdf`, now 6 pages) has a "Switch on notifications" page in English and Somali after the install steps, with pictures of the Account card and the group Home bar (made-up group). The Somali text is a draft (approve-then-correct).
- 26 Dec 2026: Dahir: get ready for friends to test: answer questions before people ask, remove testing leftovers, get feedback. See "Help and feedback". Migration `20261226210000_feedback`. Reports: `Qaaraan-Pay-ready-for-friends.pdf` (what is missing, questions only Dahir can answer) and `Qaaraan-Pay-friends-test-guide.pdf` (to send, English and Somali). New Somali lines are drafts (approve-then-correct).
- 26 Dec 2026: Dahir: push notifications for two uses: admin messages to everyone, and the group head's messages to the group or one person (see "Phone app, part 2"). Somali drafts for `push.*` and `notify.*` (approve-then-correct). 159 tests pass. Needs VAPID keys in Vercel. Report: `docs/reports/2026-12-26/Qaaraan-Pay-push-notifications.pdf`.
- 26 Dec 2026: Dahir used the staff dashboard on his phone: cleaner Home with a group search, a bar at the bottom with the main pages, account filters for every role, Delete on accounts and members, member search inside a group. He can now search by group and member name (his yes: names only, never money, proofs or chat); the privacy page and a note in every group say so. Somali drafts for the changed lines (approve-then-correct).
- 26 Dec 2026: Dahir: someone suspended or locked is still charged £1 a month until removed or deleted. `moveMember` no longer pauses Stripe; terms, staff screens, the suspended member's page and both PDFs say so (one new Somali draft, `stop.stillPaying`).
- 26 Dec 2026: Dahir: build fixes 1 to 4 from the review, without affecting anything else. See "Safety fixes". Migration `20261226190220_head_change`. All 171 earlier tests and 16 new ones pass; the journeys were tried in the browser on phone and computer sizes. Still for Dahir: add `CRON_SECRET` in Vercel.
- 26 Dec 2026: Review of permissions, dashboards and pages (`docs/reports/2026-12-26/Qaaraan-Pay-what-is-missing.pdf`). Nothing built from it yet. Fix before Stripe or real groups: leaving, removal and hand-over do not cancel the member's Stripe subscription (and a paused member cannot leave); an accepted proof cannot be undone; nobody can take over from a head who disappears; staff do not need two-step login; `CRON_SECRET` is missing on the live site, so daily emails do not go out.
- 26 Dec 2026: Dahir: he could not tell the admin side from the group side, and the old staff screens looked like a "baby dashboard". Rebuilt (see "Staff dashboard"): home with every action, Money, group controls, own roles, every screen size. Guide with pictures: `docs/reports/2026-12-26/Qaaraan-Pay-staff-dashboard-guide.pdf`. 171 tests pass; tried in the browser as super admin, admin, support, an own role, a head and a member, from 320 to 1920 wide.
- 26 Dec 2026: Dahir: research how communities collect money (qaaraan, hagbad, appeals) for a use policy, "we correct later". `docs/reports/2026-12-26/Qaaraan-Pay-community-collections-research.pdf`: allowed and not-allowed uses suggested, 5 questions for Dahir. No policy written into the app yet.
- 26 Dec 2026: Dahir: an iPhone 14 Pro Max showed Safari differently (older Safari, a row of buttons at the bottom). The iPhone steps in the app and the phone PDF now cover both: older iPhones go straight to Share; newer ones tap the address first. "Open as Web App" is marked as newer iPhones only.
- 26 Dec 2026: Dahir and a colleague found Android easier (one Install button). Apple does not let a website show an install button on iPhone, so the iPhone guide now has a drawn picture for each step, with a blue ring where to tap, and the steps that worked on his iPhone. The same pictures are in the phone PDF guide.
- 26 Dec 2026: Dahir put Qaaraan Pay on his iPhone. Safari's toolbar was shrunk and the arrow in the in-app guide is only a picture, so the working steps are: tap the address at the bottom, Share (or ⋯ then Share), Add to Home Screen (View More if hidden), Add. A PDF to send to people, English and Somali: `docs/reports/2026-12-26/Qaaraan-Pay-put-it-on-your-phone.pdf`.
- 26 Dec 2026: Dahir: build part 1 of the phone app plan. Qaaraan Pay can be added to the home screen on iPhone and Android (see "Phone app, part 1"). Somali drafts for the new `app.*` lines (approve-then-correct). 152 tests pass; tried as iPhone 13, iPhone SE, Pixel 7 and a computer.
- 26 Dec 2026: Dahir sent a YouTube video on progressive web apps (PWA) and asked how Qaaraan Pay can be on iPhone and Android. Notes and a 3-part plan (add to home screen; push notifications; App Store only later) in `docs/reports/2026-12-26/Qaaraan-Pay-phone-app-plan.pdf`. Nothing built yet.
- 26 Dec 2026: Dahir: "approve the Somali, we correct later". The 230 lines in `so.ts` that were still English (home page, two-step login by email, money out, statements, reports, asks, chat) are now in Somali, using the app's existing words (kashfiga, caddayn, xubin, odayga). The "English until approved" notes are gone. All 152 tests pass; Somali screens checked on a phone-sized screen. Known: two bottom-bar words are cut short on phones (older approved lines).
- 26 Dec 2026: Dahir: keep everything in the notes so a new chat needs no explaining. Status brought up to date and a "How Dahir works" section added.
- 26 Dec 2026: Dahir: a How to use guide for people, as a PDF with pictures (`docs/reports/2026-12-26/Qaaraan-Pay-how-to-use-guide.pdf`): the group head from sign-up, email, two-step login, opening the group and inviting; a member from the invite link to joining and "I paid in"; and what everyone sees after the head adds a bank statement (Home, Statement, monthly reports), with a made-up 5-payment example. Pictures from a test copy with made-up names. A short explainer video may come later.
- 26 Dec 2026: Dahir: keep every PDF and report in the project folder. Today's three PDFs and their HTML are in `docs/reports/2026-12-26/`; `scripts/make-report-pdf.mjs` remakes a PDF from its HTML.
- 26 Dec 2026: Dahir: two-step login by a 6-digit email code instead of an authenticator app, required for the group head only, with "Trust this phone for 30 days". `src/lib/auth.ts` (otpOptions), sign-in code page, Security page, banners on the group and new-group pages. 152 tests pass; tried the whole journey on a phone-sized screen (switch on, sign in with code, trusted phone signs in without one).
- 26 Dec 2026: Live bug after test mode was switched off: the Account page and group pages crashed (code 674946968) for anyone in a group made in test mode, because those groups only opened while test mode was on. Fixed in `src/lib/crypto.ts` and `groups.ts`; such groups now open and are moved to the master key. The error page's Try again now asks the server again. 151 tests pass.
- 26 Dec 2026: Dahir: SEO, AEO and GEO for qaaraanpay.com. Read-only check with the Midnimo `/seo` skill found every page set to noindex, no sitemap or robots.txt, no main address, one description for every page, no schema and no share picture. All fixed (see "Search engines"), hidden until test mode is off. 149 tests pass.
- 24 Dec 2026: Dahir: a page to test emails on the live site. `/staff/email-test` (Staff menu, "Test email"; `src/lib/email-test.ts`) shows whether RESEND_API_KEY and EMAIL_FROM are set and sends one test email. Claude decided: any staff role can use it; it sends only to the signed-in person's own address, at most once a minute, and each send is in the access log (`staff.sent_test_email`). English only, like the other staff screens.
- 24 Dec 2026: Dahir: contact email domain changed from qaaraan-pay.com (not bought) to qaaraanpay.com (no hyphen). `src/lib/legal.ts` now has `support@qaaraanpay.com` and `info@qaaraanpay.com`. Still needed before these go live: the domain itself working and receiving mail, and (if it's also meant to send mail, e.g. as `EMAIL_FROM`) verified with Resend.
- 23 Dec 2026: Dahir: "Proofs" taken off the phone bottom bar. The odayga's bar is Home, Statement, Group chat, Members. While a proof is waiting, a red "Proofs to check" button shows on Home, on phones too. Members keep "I paid in" on the bar.
- 23 Dec 2026: Dahir tried pictures on the live site several times and they did not work well, so pictures were taken off the statement upload. To bring them back, see pull request 6. The reworded statement lines are English in `so.ts` until approved.
- 23 Dec 2026: Dahir: people must be able to add PDF, Excel, CSV and pictures, and pictures were too unreliable. Photo reading rebuilt and Excel added. The picture that failed before now reads fully, as do made-up photos with shadow, tilt, an angle, a quarter turn, small size and heavy compression. Not yet tried with a real camera photo or a real bank's Excel file. 140 tests pass. `st.errOldExcel` and the reworded statement lines are English in `so.ts` until approved.
- 23 Dec 2026: Dahir reported a statement read wrongly (the bank and the app did not agree). Causes: column titles printed with wide-spaced letters were not recognised in the PDF, and a photo lost the decimal point of two amounts. Both fixed in `bank-text.ts`, with made-up tests. The warning now names a gap or a statement that does not add up. Migration `20261223210000_remove_statement`. 131 tests pass. New `warn.*`, `rs.*` and `st.anyway` lines are English in `so.ts` until approved.
- 23 Dec 2026: Dahir: "Proofs to check (0)" is also gone from Home on computers; the button shows only while a proof is waiting.
- 23 Dec 2026: Dahir: monthly PDF report that members can share. 127 tests pass. New `report.*` and `spend.*` lines are English in `so.ts` until approved.
- 23 Dec 2026: Dahir: the computer sidebar no longer shows "Proofs to check (0)". Claude decided it comes back only while a proof is waiting, so none is missed. The phone bar is unchanged.
- 23 Dec 2026: Dahir: each statement and each month shows "Difference" (money in minus money out, with a plus or minus) after money in and money out. `money.difference` is English in `so.ts` until approved.
- 23 Dec 2026: Dahir: Statement page lists each bank statement with its start and end date; tap one to see only its payments and its start and end balance. "All statements together" shows every payment month by month. "Ask members to pay" can go to everyone or chosen members. Migration `20261223200000_separate_statements` also fills in statements added before. 122 tests pass. New lines are English in `so.ts` until approved.
- 23 Dec 2026: Dahir: Statement page shows "Balance" (the bank's closing balance and its date) beside money in minus money out, and the balance at the end of each month in the list. Statements can be PDF, photo or CSV. New "Ask members to pay" button for the odayga, shown to everyone on Home. Fixed: the opening balance was missed when the first line had no balance; money out confirmed by the bank could be recorded again. New lines are English in `so.ts`, and one drafted Somali server line ("Choose today or a later date."), all need Dahir's approval. 120 tests pass (run with `QP_SKIP_EMAIL_VERIFICATION` empty). Not yet tried with a real bank's PDF.
- 23 Dec 2026: Dahir: remove the two-step login requirement, sign in with email and password only. Two-step login is now optional everywhere: staff screens (`requireStaff`), opening a group, running a group (invites, editing, recording money in or out, removing members), and hand-over (the new odayga no longer needs it either). The feature itself still exists under Account → Security for anyone who wants it; existing accounts that already switched it on will still be asked for a code at sign-in until they turn it off there themselves. Removed the now-misleading "switch on two-step" banners and the staff-link gate on the Account page (the Staff button used to stay hidden without two-step login even though reaching `/staff` itself no longer needs it). Updated `tests/groups.test.ts` and `tests/security.test.ts`, which tested the old requirement, to test the new one instead.
- 22 Dec 2026: Dahir reported pages failing on and off with a server error. Cause not confirmed (no log access). Hardened `src/lib/db.ts`: pooled Prisma Postgres host, small pool, short idle timeout. Added `app/error.tsx` with a retry button and the error code.
- 22 Dec 2026: Statement page: clean white summary card (no "no bank statement" line); buttons are Add money and Record money out.
- 22 Dec 2026: Dahir: Home has one "Add money" button for the odayga (`?view=add`) with two choices: one payment, or a whole month from the bank's CSV. "Add a bank statement" is no longer its own Home button.
- 22 Dec 2026: Fix: the odayga's pay-in button was hidden on phones. Home now shows "Add money" for the odayga.
- 22 Dec 2026: Dahir: removed the "Get your group started" card from Home (invite is on Members, the bank statement has its own button). The chart box always shows, with a "no money yet" line when empty.
- 22 Dec 2026: Members page shows the members first; "Invite people" is a button at the top that opens a small panel.
- 22 Dec 2026: Home redesigned: balance with this month's rise or fall, money in and out cards, a monthly chart (in/out bars and balance candles, green up, red down) with a figures table. New lines are English in `so.ts` until approved. `tests/monthly.test.ts` not yet run.
- 22 Dec 2026: Bottom bar for the odayga is Home, Statement, Group chat, Members, Proofs (with a count); "I paid in" is a button on Home. Members keep "I paid in" in the fifth place, as they cannot check proofs.
- 22 Dec 2026: Dahir: no side menu on phones. Bottom bar is Home, Statement, I paid in, Group chat, Members (Account is the photo in the header). Home has buttons only for pages not on the bar (Record money out, Add a bank statement, Proofs to check). Sign out is on the Account page. Computers keep the sidebar.
- 22 Dec 2026: "Group details" moved out of the side menu to the Account page, under the group, for the odayga only.
- 22 Dec 2026: On phones the side menu no longer repeats the bottom bar pages (Home, Statement, I paid in, Group chat, Account). Computers still list them in the sidebar, as they have no bottom bar.
- 22 Dec 2026: Group chat opens a chat list like WhatsApp (Everyone, then each person, with the count of people, last message and unread). The typing box shows only after tapping one (`?to=everyone` or `?to=<member>`). This replaces the "Send to" row.
- 22 Dec 2026: Dahir asked for a fuller chat (this replaces "messages cannot be edited"). "⋯" on each message: Reply (same conversation only), Copy, Edit (own, 15 minutes, marked "edited"), Delete. In-app panel (`components/sheet.tsx`) instead of browser pop-ups, also for cancelling money out. "Send to" row always shows. Swipe: shorter, instant feedback, neighbours prefetched, `staleTimes.dynamic` 30s. Migration `20261222135500_chat_reply_edit`. New Somali server line for the 15-minute message, and new lines English in `so.ts`, all need Dahir's approval.
- 22 Dec 2026: Phones: swipe left or right to move between the tab bar pages (Home, Statement, I paid in, Group chat, Account), `src/components/swipe.ts`. Ignored on boxes, sideways-scrolling rows, screen edges, and when something typed or picked is not sent yet.
- 22 Dec 2026: Private messages (Dahir: only the sender and the person it is sent to see them, not the odayga). `message.toMembershipId` (empty = group) and `readAt`, migration `20261222134500_private_messages`. Chat page has a row to pick Everyone or one member (`?to=`). Every message query must say which it wants. Not end-to-end encrypted: stored with the group key like group chat. New lines English in `so.ts` until approved; new tests in `tests/chat.test.ts` not yet run.
- 22 Dec 2026: Dahir found the signed-in screens too big. Inside the app (`[data-app]` on the shell) the root font size is 87.5% and inputs stay 16px; compact group home card and action buttons; narrower group pages. The public website is unchanged.
- 22 Dec 2026: Money out: the odayga records it (`?view=out`, source `MANUAL`, migration `20261222133000_money_out`). A later bank line with the same amount within 3 days confirms it, so it is not counted twice. A mistake is cancelled (line stays at £0.00, change shown to all); no edits to amounts. Compact statement screen and new "I paid in" screen. New lines are English in `so.ts` until approved. Test `tests/money-out.test.ts` not yet run. Known limit (as with proofs): an entry dated before the first statement is already inside its opening balance, so it counts twice.
- 22 Dec 2026: Group chat rebuilt as a compact app-style screen (slim header, small bubbles, one-line box, round send button); smaller test banner and phone header. Speed: loading placeholders, some database reads run together, and `/api/health` now shows `serverRegion` and `databaseMs`. The Vercel project is under `midnimo-s-projects1`, which the connected Vercel account cannot see.
- 22 Dec 2026: Signed-in pages now have a phone tab bar (Home, Statement, I paid in, Group chat, Account) besides the sidebar, because Dahir wants to move between pages like in the Claude app (this replaces the earlier removal of bottom tabs). No website footer inside the app, so group chat no longer lands on it. Account page restyled with shortcuts.
- 22 Dec 2026: Dahir: keep the Baasey quality but look different from the Quran academy, and fit laptop screens. Now one typeface (DM Sans), inset rounded hero with coin rings, pill menu, mixed feature cards, separate figure tiles, boxed steps. Colours unchanged. Test laptop sizes (1280×600, 1366×650, 1536×730) as well as phones.
- 22 Dec 2026: Dahir asked for the layout of Baasey.com with the same blue colours: contact bar, two-line logo, underlined menu, hero with an example group card, figures strip, icon cards, footer columns, side panel on sign-in screens; fonts now Plus Jakarta Sans with Fraunces headings. The drawn hero picture (`hero-art.tsx`) is gone. New `land.*` and `foot.*` lines are English in `so.ts` until the Somali is approved. Nothing in the Baasey repo was changed.
- 22 Dec 2026: Dahir chose the blue design from his `qaaraan-pay-design.html` over black and gold: navy, royal-blue buttons, pale blue, amber; DM Sans; smaller type scale. Same hands logo, recoloured.
- 22 Dec 2026: Logo is now two hands holding money. Dahir's contact details are in `legal.ts` (address, a phone number (removed 27 Dec 2026), support@ and info@qaaraan-pay.com) and the footer. **The domain qaaraan-pay.com is not bought yet, so those emails do not work**; ICO number still empty.
- 22 Dec 2026: New logo (`logo.tsx`, `app/icon.svg`: five people forming one circle, no letter) in every header; hero picture redrawn as the app's group screen with a payment card and "Bixi Qaaraanka".
- 22 Dec 2026: New hero drawing: phone with the Qaaraan Pay logo, "Bixi Qaaraanka" (Dahir's wording), a payment card, pound notes and coins.
- 22 Dec 2026: Signed-in logo and a "Website home page" sidebar link lead to `/`; signed-in visitors see "My account" on the home page buttons; hero drawing uses only black, gold, white and grey. `nav.website` is English in `so.ts` until approved.
- 22 Dec 2026: New public header (full links, phone menu) and home page: drawn hero picture, features, how it works, who it is for, safety, price, questions, closing call (`page.tsx`, `landing.css`, `hero-art.tsx`). New `land.*` lines are English in `so.ts` until the Somali is approved.
- 22 Dec 2026: New design applied to every page: pill buttons, soft inputs, one card shape, new home, about, sign-in, account and statement layouts.
- 22 Dec 2026: Language button moved from the footer to every header; footer is links only; bottom tabs removed so the sidebar is the one menu (now with group name and proofs to check).
- 22 Dec 2026: Black and gold design chosen. One type scale in `globals.css`. Signed-in sidebar and phone menu (`src/components/shell.tsx`), tabs inside a group, a group home (`dashboard.tsx`) with who has paid this calendar month, and `?view=` screens for statement, pay, members, upload, proofs and details. Eight new `dash.*`/`nav.*` lines are English in `so.ts` until the Somali is approved. The profile photo and statement-columns Somali lines added the same day still need approval too.
- 22 Dec 2026: Profile photo: anyone can set a small photo on `/account` (cropped to a square in the browser, stored as a data: URL in the user's own `image` column, no new table). Shown next to the person's name in the header, the group's member list, and group chat. Not shown to staff, who deliberately see minimal identifying information. The bank statement upload box now also states which columns it reads, so it is clearer before someone tries.
- 15 Dec 2026: Added a public header (Home/About/Sign in/Create account), an About page, a branded 404 page, and a "Jump to" quick-nav on the odayga's group page (Invite, Bank statement, Members, Group details).
- 12 Dec 2026: Built and published the demo.
- 12 Dec 2026: Replaced the spending paragraph with groups, totals and bars.
- 12 Dec 2026: Created this file.
- 13 Dec 2026: Wrote `PLAN.md` from Dahir's answers: £10 once for the odayga, first month free, £1 a month per member, one group per odayga, privacy Level 1, group chat, reject needs a reason, web first and apps later.
- 12 Dec 2026: Moved from `Documents/xildhiban/group-savings-demo` into Midnimo OS.
- 13 Dec 2026: Moved into its own repository, Qaaraan-Pay (`Documents/Qaaraan-Pay`).
- 14 Dec 2026: the super admin command accepts unconfirmed accounts while test mode is on (live emails are off).
- 13 Dec 2026: Somali approved by Dahir and switched on live (English | Soomaali buttons in the footer).
- 13 Dec 2026: Phase 6 step 5, Somali language switch on every member screen; Somali drafted (373 lines) and hidden live until Dahir approves. 99 tests pass.
- 13 Dec 2026: Phase 6 step 4, privacy policy and terms pages, sign-up agreement box (enforced on the server), footer links. 95 tests pass. Business details still to be added.
- 13 Dec 2026: Phase 6 step 3, data rights: download my data and close my account. 94 tests pass.
- 13 Dec 2026: Phase 6 step 2, security check (`SECURITY-CHECK-2026-12-13.md`): paid-until only from money really taken, staff log no longer names removed members, odayga needs two-step login on every action, Stripe retries handled, Content Security Policy added. 89 tests pass.
- 13 Dec 2026: Phase 6 step 1, emails: Resend sending, proof and payment notices, daily reminders and chat summary, chat email switch. 85 tests pass. Live needs RESEND_API_KEY, EMAIL_FROM and CRON_SECRET in Vercel.
- 13 Dec 2026: Wrote the phase 6 launch plan with live prices (`PHASE-6-LAUNCH.md`, phone page https://claude.ai/artifact/EkXGUh4xbkzrTkMyjfJyae). Waiting for Dahir's decisions.
- 13 Dec 2026: Built phase 5: group chat (encrypted, delete own, odayga removes, unread count) and payment status on staff screens. 78 tests pass.
- 13 Dec 2026: Built phase 4: Stripe £10 and £1 a month, free month, 7 days grace, pause, Stripe customer page, webhook. Off until Stripe keys are added. 70 tests pass.
- 13 Dec 2026: Built phase 3: proof of payment, bank CSV statements, matching, balance, bank check and corrections. 57 tests pass; tried member and odayga journeys on a phone-sized screen.
- 13 Dec 2026: Built phase 2: groups, encryption, invite links, joining, leaving, removing, hand-over. 35 tests pass; tried odayga and member journeys in the browser on a phone-sized screen.
- 13 Dec 2026: Live sign-up failed: Vercel's Production had no BETTER_AUTH_SECRET or BETTER_AUTH_URL (found with the new `/api/health`). Added the email-off test mode at Dahir's choice.
- 13 Dec 2026: First Vercel deploy failed ("Can't resolve '@/generated/prisma/client'"): the generated database code is git-ignored. Fixed: `build` and `postinstall` run `prisma generate`; `vercel-build` also runs `prisma migrate deploy`. The app now builds without a database address.
- 13 Dec 2026: Dahir approved `PLAN.md`. Built phase 1: logins, email confirmation, password reset, two-step login, roles, staff screens and the append-only access log. 16 tests pass; tried in the browser on a phone-sized screen.
