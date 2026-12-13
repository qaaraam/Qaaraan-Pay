# Qaaraan Pay: phase 6 launch plan

Updated 13 December 2026. Steps marked **Done** are built and live on the test site. Nothing has been bought or signed up for yet.

**Goal:** one real group (5 to 10 people you know) uses Qaaraan Pay for 4 weeks, paying real fees, with their data safe.

## 1. What it costs to run

Prices checked today. Each figure is tagged **seen** (on a price page or several sources), **inferred** or **unknown**.

| What | Cost | Needed when | Tag |
|---|---|---|---|
| Vercel Pro (hosting) | $20 a month (about £16) | Before charging anyone: the free plan is for non-commercial use | seen |
| Database (Prisma Postgres) | Free plan has a hard cap of 200,000 operations a month. Starter is about $10 a month | At launch. An open chat checks for messages every 10 seconds, so one busy group could reach the free cap | Free cap: seen. Starter price: seen in one source only |
| Email (Resend) | Free: 3,000 emails a month, at most 100 a day. Pro: $20 a month | Free is enough for the first groups | seen |
| Domain, such as qaaraanpay.com | About £10 a year | Before launch | inferred |
| ICO data protection fee | £52 a year (tier 1), or £47 by direct debit | Before real people's data is stored. The law requires it for a business that stores personal data | seen |
| Stripe | No monthly fee. 1.5% + 20p per standard UK card. Premium cards cost more | Per payment | seen |
| Stripe Billing (the £1 a month) | Probably 0.7% of each payment; the UK rate is not confirmed | Per payment | unknown |
| Privacy policy and terms checked by a solicitor | Not priced | Your choice: Claude drafts them either way | unknown |

**Running total:** about **£24 a month** (Vercel plus the database), plus about **£62 a year** (ICO plus domain).

**What one member brings in:** Stripe keeps about 22p of each £1, so you keep about **77p** a month. About **31 paying members** would cover the running costs. Each odayga's £10 leaves about **£9.65**. (inferred)

## 2. What Claude builds (no extra cost)

1. **Done: emails, for real.** Connect Resend to the app's existing emails (sign-up, password reset), then add these:
    - your free month ends in 3 days;
    - your payment failed;
    - your proof was accepted or rejected;
    - you have new chat messages (at most once a day).
2. **Somali.** A language switch: English and Somali on every page. Claude writes English first. Claude and the Somali writer draft the Somali, and you correct it before it goes live. Following your rules: Heerka, no em dashes, no emojis in first contact.
3. **Your rights under UK data law.** Members can download their own data and close their account. Their payments stay in the group's statement under "Former member", because the group's records must stay complete.
4. **Done: security check.** Claude reviews the whole code for security problems and fixes what it finds, then you get a short report. This covers:
    - the security headers the browser gets;
    - limits on repeated sign-in attempts;
    - the uploads, the Stripe webhook and every permission check;
    - known problems in the libraries the app uses.

    Result: no serious problem; 4 smaller issues fixed and a Content Security Policy added.
5. **Privacy policy and terms.** Plain English, then Somali. They say:
    - the app never holds or moves savings;
    - what is stored, and that it is encrypted;
    - who processes it (Vercel, Prisma, Stripe, Resend);
    - how long it is kept, and how to complain to the ICO.
6. **Error alerts.** You get told when the live site has errors, using Vercel's own logs.
7. **Clean start.** Clear the test accounts and test groups from the live database. Claude asks you before deleting anything.

## 3. What only you can do

| Step | Why | Cost |
|---|---|---|
| Decide who receives the money: Midnimo or a new company | Stripe needs the business name, address and bank account | Free (a new company costs £50 at Companies House: inferred) |
| Pay the ICO fee | Legal requirement | £52 a year |
| Buy the domain | People trust a proper address | About £10 a year |
| Upgrade Vercel to Pro, and the database to Starter | The free plans don't allow a paid service, and the database cap | About £24 a month |
| Create the Stripe account and verify it | Only you can give ID and bank details | Free |
| Set the name on card statements, such as QAARAAN PAY | Members recognise the charge | Free |
| Create the Resend account and verify the domain | Real emails | Free |
| Fix `QP_MASTER_KEY` in Vercel and keep a copy in a password manager | The live site still reports it **missing** today. Real groups must not use the test key | Free |
| Correct the Somali text | Only you can judge it | Free |
| Find the first group | 5 to 10 people you know, with a real goal and a treasurer | Free |

## 4. Launch day, in order

1. Point the domain at Vercel.
2. Switch on Resend, then remove `QP_SKIP_EMAIL_VERIFICATION`: the orange test bar disappears and new accounts must confirm their email.
3. Check that `QP_MASTER_KEY` shows as set on the health page.
4. Clear the test data, after your yes.
5. Add the live Stripe keys and the webhook.
6. Pay the £10 yourself with your own card as the first real test, then refund it from Stripe.
7. Invite the first group. Check in with the odayga after week 1 and week 4.

## 5. Decisions for you

1. Who receives the money: Midnimo or a new company?
2. A solicitor check of the terms, or Claude's draft only for the first group?
3. Offer £12 a year as well as £1 a month? (Stripe would keep about 38p a year instead of about £2.60.)
4. The order of the build: **emails (done) → security check (done) → data rights → Somali → policy pages**. Somali comes late so the wording is final before you correct it.

## 6. What is still open from earlier phases

- Stripe test payments: waiting for your test key.
- The bank statement reader: try it with the first group's real bank file.
- Phone apps (phase 7): after the first group has used the web app for 4 weeks.
