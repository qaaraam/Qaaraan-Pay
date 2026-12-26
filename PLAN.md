# Qaaraan Pay: build plan

Version 1, 13 December 2026. **Waiting for Dahir's approval. Nothing is built or paid for yet.**

## What we are building
A secure web app where a group saves money for one goal. Everyone in the group sees the same statement: money in, money out and the balance. The money stays in the group's own bank account. Qaaraan Pay only shows the records and charges a small fee for the service.

First the website, which works well on phones and can be added to the home screen. Phone apps for iPhone and Android come later (phase 6).

## Decided by Dahir (13 Dec 2026)
- **Odayga (group admin):** pays **£10 once** to open a group, then pays nothing more. Each odayga runs **one group only**.
- **Members:** the group's **first month is free**. After that, each member pays **£1 a month** through Stripe.
- **Proof:** members add money only by sending proof. The odayga accepts or rejects it, and **must write a reason when rejecting**.
- **Statements:** the odayga uploads bank statements, which add or take away money.
- **Privacy, Level 1:** group data is encrypted, and only that group's members can open it. Staff never see balances, proof or messages. The super admin can see group and member names (Dahir, 26 Dec 2026). Every access is logged.
- **Chat:** one **group chat** per group.
- **Platform roles:** super admin, admin and support.
- **Decide simple logic questions without asking.** They are listed below so Dahir can see them.

## Decided by Claude (change any of these)
| Question | Decision |
|---|---|
| Does the app hold or move savings? | **No.** Stripe takes only the £10 and £1 fees. Holding savings would need an FCA licence. |
| Country and currency | UK, pounds. |
| Languages | English and Somali. Every Somali screen is checked by Dahir before launch. |
| Can a member be in more than one group? | Yes, with one login. |
| More than one odayga in a group? | No, as Dahir decided. The odayga can hand the group over to another member. |
| Who gets the free first month? | Everyone in the group, counted from the day the odayga opens it. Members who join later pay from the day they join. |
| Does the odayga pay £1 a month? | No. |
| A member stops paying | 7 days' grace with a reminder, then their account is paused (they can't see the group) until they pay. Their records are kept. |
| Proof format | Photo (JPG or PNG) or PDF, up to 10 MB. |
| Can a member change an accepted payment? | No. Only the odayga can correct it, and corrections are shown to everyone. |
| Statement format | CSV, PDF or photo. |
| Amounts already in the app | A statement line that matches an accepted proof is linked to it, not added twice. |
| Balance check | If the app's balance differs from the bank's, the whole group sees a warning. |
| Login safety | Email and password. Two-step login (an authenticator-app code) is required for the odayga and all staff, and optional for members. |
| Forgotten password | Reset link by email. |
| Leaving a group | A member can leave. The odayga can remove a member with a reason. Their past payments stay in the statement. |
| Deleting a group | Only the odayga, after a 30-day wait, with notice to everyone. The data is then deleted for good. |
| Refunds of the £10 | Within 14 days if no member has joined, handled by a staff admin in Stripe. |

## Who can do what
| Role | Can | Can never |
|---|---|---|
| **Super admin** (Dahir) | Manage staff and make roles; suspend or remove groups and members; see fees paid; see accounts, billing, payments and the access log; lock an account | See group data: balances, proof, statements or chat (names: yes, since 26 Dec 2026) |
| **Admin** (staff) | Suspend groups and members; see fees paid; help with accounts and billing; refunds; lock an account | See names inside groups or any group data; manage staff |
| **Support** (staff) | Read help requests; see account and billing status; send password-reset links | Same as above; refunds |
| **Odayga** | Open the group (£10); invite by link; accept or reject proof; upload statements; correct entries; chat; remove members; hand over the group | Change bank dates or amounts; see other groups |
| **Member** | Register by invite link; pay £1 a month; send proof; see balance and statement; chat | Change the balance; see other groups |

## How privacy works (Level 1)
- **Encryption:** each group has its own secret key. Names, amounts, notes, proof files, statements and chat are stored encrypted with it. The group keys are themselves locked by a master key kept outside the database.
- **Access:** the app opens a group's data only for a signed-in member of that group. Staff screens have no route to it.
- **Logging:** every view, change, approval and staff action is written to a log that can't be edited.
- **Honest limit:** with Level 1, the person running the servers could in theory reach the data. This is how most banking apps work. Level 2 (where even the server can't read it) can come later, but then lost passwords lose data.
- **Also:** HTTPS everywhere, private file storage, short-lived links to files, login limits against guessing, regular backups, and a security check before launch.

## Technology
- **Next.js with React and TypeScript:** one project for the pages and the server, running on Node.js.
- **PostgreSQL** database, with **Prisma** to work with it safely.
- **Better Auth** for logins, two-step login and roles.
- **Stripe** Checkout for the £10, and Stripe Billing for the £1 a month.
- **Private file storage** for proof and statements, encrypted.
- **Resend** for emails: invites, password resets and reminders.
- **Tests:** automatic tests for the money logic and permissions (Vitest), and browser tests of the main journeys (Playwright). Stripe is tested in test mode first.
- **Later phone app:** React Native (Expo), using the same server, so nothing is built twice.

## Build phases
Each phase ends with something Dahir can try on his phone before the next starts.

| Phase | What | Dahir can try |
|---|---|---|
| 1. Base (built 13 Dec, on this computer) | Project, database, logins, roles, two-step login, access log | Sign up, log in, two-step code |
| 2. Groups (built 13 Dec) | Odayga opens a group, invite link, members register and join | Open a test group and invite people |
| 3. Money records (built 13 Dec) | Proof upload, accept or reject with reason, statement upload, balance, warnings, corrections | The full statement flow, as in the demo |
| 4. Payments (built 13 Dec, waiting for Stripe test keys) | Stripe: £10, free first month, £1 a month, grace and pause | Pay with Stripe test cards (no real money) |
| 5. Chat and staff (built 13 Dec) | Group chat; super admin, admin and support screens (no group data) | Chat; the staff view |
| 6. Launch | Somali text checked, security check, privacy policy and terms, real Stripe account, first real group | A real group uses it |
| 7. Phone apps | iPhone and Android apps, with app store accounts | Install from the stores |

**Later, not in version 1:** AI weekly summaries, a live bank connection (needs FCA approval), mobile money (EVC Plus and Zaad).

## Costs (check live prices before each sign-up)
| Item | Price | Tag |
|---|---|---|
| Building | Claude's work; no extra fee | |
| Domain name | About £10 a year | inferred |
| Vercel hosting | Free while testing; Pro about $20 a month for the live app | seen (docs); Hobby non-commercial: inferred |
| Postgres database (for example Neon) | Free tier to start; check the price for the live app | unknown |
| File storage and email | Free tiers are likely enough at the start | inferred |
| Stripe on each £1 | About 1.5% + 20p for standard UK cards, so about **21.5p of each £1** | seen |
| Stripe Billing | 0.7% seen on other countries' pages; not confirmed for the UK | unknown |
| Apple and Google stores (phase 7) | About $99 a year and $25 once | inferred |
| Security check and legal pages | Depends on who does them | unknown |

**Suggestion on the £1:** Stripe keeps about a fifth of each £1. Offering **£12 a year** as well (Stripe fee about 38p, 3%) would keep much more. You decide; monthly stays the default.

## Not decided yet
- The **name on the bank card statement** for the fees, for example "QAARAAN PAY".
- Which company owns Qaaraan Pay and receives the Stripe money (Midnimo, or a new company).
- Who writes the privacy policy and terms; a UK lawyer is best before launch.
- Whether a member who wants to save but **can't pay £1** can be paid for by the odayga.

## Risks
- **Time:** Midnimo OS puts the weekly video and the $12 Ad Lab sale first. This build needs regular weekly time.
- **Law:** taking fees is fine. Holding or moving savings, or a live bank connection, needs FCA permission.
- **Trust:** one data leak would end the product, so security comes before features.
