# Reports, 26 December 2026

| PDF | Made from | What it is |
|---|---|---|
| `Qaaraan-Pay-Google-search-report.pdf` | `html/google-search-report.html` | Google and AI search (SEO, AEO, GEO): what was fixed, where it stands, what is still missing. |
| `Qaaraan-Pay-sign-in-and-admin-report.pdf` | `html/sign-in-and-admin-report.html` | The main admin (super admin), email codes for group heads, and what is still missing. |
| `Qaaraan-Pay-Google-Search-Console-guide.pdf` | `html/google-search-console-guide.html` | Step-by-step Google Search Console and Bing set-up, for the colleague who runs it. |

To update one: change its HTML, then run

```bash
node scripts/make-report-pdf.mjs docs/reports/2026-12-26/html/google-search-report.html docs/reports/2026-12-26/Qaaraan-Pay-Google-search-report.pdf
```

The SEO check behind the first report is in `docs/seo/2026-12-26/`.
- `Qaaraan-Pay-how-to-use-guide.pdf`: How to use Qaaraan Pay, step by step with pictures, for group heads and members, including what everyone sees after the head adds a bank statement, with a 5-payment example (from `html/how-to-use-qaaraan-pay.html`, pictures in `html/img/how-to/`). Pictures taken from a test copy with made-up names.
- `Qaaraan-Pay-phone-app-plan.pdf`: Qaaraan Pay on iPhone and Android: notes from the YouTube video on progressive web apps and the 3-part plan (from `html/phone-app-plan.html`).
- `Qaaraan-Pay-put-it-on-your-phone.pdf`: Put Qaaraan Pay on your phone: iPhone (Safari) and Android (Chrome) steps, then switching on notifications, in English and Somali, to send to people (from `html/put-qaaraan-pay-on-your-phone.html`).
- `Qaaraan-Pay-staff-dashboard-guide.pdf`: The staff dashboard, step by step with pictures: roles, your own roles, money, who has not paid, suspend and remove (from `html/staff-dashboard-guide.html`, pictures in `html/img/staff/`). Made-up people and payments.
- `Qaaraan-Pay-community-collections-research.pdf`: how communities collect money today (qaaraan, hagbad/ayuuto, appeals), UK rules, and a suggested list of allowed and not-allowed uses for the Qaaraan Pay use policy. First draft (from `html/community-collections-research.html`).
- `Qaaraan-Pay-what-is-missing.pdf`: every role and page today, five things to fix before real groups join, missing permissions and pages, ideas, and a suggested order (from `html/what-is-missing.html`).
- `Qaaraan-Pay-safety-fixes.pdf`: the four safety fixes, how to use them, and the steps for the daily email secret (from `html/safety-fixes.html`).
- `Qaaraan-Pay-push-notifications.pdf`: phone app part 2, push notifications: what is built (group head messages, admin notices), how to switch them on with two keys in Vercel, and what was checked (from `html/push-notifications.html`, pictures in `html/img/push/`).
- `Qaaraan-Pay-personal-invites.pdf`: invites for one person and one email, and the check that no group can see another (from `html/personal-invites.html`).
- `Qaaraan-Pay-ready-for-friends.pdf`: what changed, what is still missing before friends test, and questions people may ask that only Dahir can answer (from `html/ready-for-friends.html`).
- `Qaaraan-Pay-friends-test-guide.pdf`: what friends should try and how to send feedback, English and Somali, to send to them (from `html/friends-test-guide.html`).
