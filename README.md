# Qaaraan Pay

Group savings app.

Started 10 Dec 2026. A group saves for one agreed purpose; every member sees every payment in and out, like a shared
statement (read-only bank access). At first a test only, unless a group will pay.

**12 Dec 2026:** clickable demo built: https://claude.ai/artifact/Aawx5xGk1EZ9BJz6idWvnU.
**13 Dec 2026:** the real web app started. Phase 1 (logins, two-step login, roles, access log) is built. Read `CLAUDE.md`
for how to run it, decisions and next steps.

| File | What it is |
|---|---|
| `research-2026-12-10.html` / `.pdf` | US + UK bank-data options, prices, free ways to start, next steps |
| `CLAUDE.md` | Project memory: decisions, UK bank research, questions to ask, next steps, change log |
| `demo/` | The clickable demo (`index.html`) and its earlier version |
| `PLAN.md` | Build plan for the full app: roles, fees, privacy, technology, phases, costs |
| `src/` | The web app (Next.js): pages in `src/app`, logins and rules in `src/lib` |
| `prisma/` | Database tables and migrations |
| `scripts/` | Local database (`db.ts`) and the first super admin (`make-super-admin.ts`) |
| `tests/` | Automatic checks (`npm test`) |

## Set up on a new computer (for someone joining the project)

You need Node.js and Git. You do not need any of the live site's keys.

1. Get the code: `git clone https://github.com/qaaraam/Qaaraan-Pay.git`, then `cd Qaaraan-Pay`.
2. Copy the example settings: `Copy-Item .env.example .env` (Windows PowerShell) or `cp .env.example .env` (Mac, Linux).
3. Open `.env` and fill in the first part with your own values. The notes in the file say how.
4. `npm install`
5. `npm run db` and leave it running. Open a second terminal for the next steps.
6. `npx prisma migrate dev`
7. `npx next dev -p 3400`, then open http://localhost:3400.

If sign-up says "Failed to check password", see step 4 of "How to run it on this computer" in `CLAUDE.md`.

`.env` holds real values and is ignored by Git. Only `.env.example`, which has no real values, is kept in the repository.

## The settings in Vercel (live site)

The live values are only in Vercel (project, then Environment Variables). The names are the same as in `.env.example`.

| Setting | Live site | Type in Vercel |
|---|---|---|
| `DATABASE_URL` | Needed | Secret |
| `BETTER_AUTH_SECRET` | Needed | Secret |
| `BETTER_AUTH_URL` | Needed: `https://www.qaaraanpay.com` | Config |
| `QP_MASTER_KEY` | Needed. Never change it, and keep a backup | Secret |
| `RESEND_API_KEY` | Needed, to send emails | Secret |
| `EMAIL_FROM` | Needed, to send emails | Config |
| `CRON_SECRET` | Needed, for the daily reminders | Secret |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Only when payments are switched on | Secret |
| `QP_SOMALI`, `QP_HIDE_FROM_SEARCH` | Optional | Config |
| `QP_SKIP_EMAIL_VERIFICATION`, `QP_SKIP_PWNED_CHECK` | Leave out | |

Vercel cannot show a Secret again after it is saved. The Prisma database also adds `POSTGRES_URL` and
`PRISMA_DATABASE_URL`; the app does not use them, but they are secret too.
