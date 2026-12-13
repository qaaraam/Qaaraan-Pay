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
