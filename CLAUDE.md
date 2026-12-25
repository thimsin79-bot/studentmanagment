# School Management App — Claude notes

Bilingual (Khmer / English) school management system for kindergarten to grade 12.

## Stack
- Next.js 16 (App Router, JavaScript, Turbopack). `cacheComponents` and `partialPrefetching` are enabled in `next.config.mjs`.
- Read `node_modules/next/dist/docs/` before changing Next.js code. APIs differ from older versions (see `AGENTS.md`).
- Prisma 7.10.1 with PostgreSQL (`@prisma/adapter-pg`, `pg`). Schema: `prisma/schema.prisma`. Generated client: `generated/prisma` (git-ignored).
- The current UI is a legacy vanilla-JS app. `app/page.js` is a `'use client'` page that calls `initSchoolApp()` from `lib/schoolApp.js`. Data is still stored in the browser (`localStorage` key `schoolSystem.v1`).

## Commands
- `npm run dev` — development server on http://localhost:3000
- `npm run build` — runs `prisma generate` then `next build`
- `npm start` — serves the production build
- `npm run db:migrate` — `prisma migrate deploy`
- `npm run db:status` — `prisma migrate status`

## Layout
- `app/` — routes, `layout.js`, `page.js`, `globals.css`
- `lib/schoolApp.js` — all app logic and screens (rendered into `#nav` and `#app`)
- `lib/db.js` — Prisma client singleton (server only; not imported yet)
- `data/admin-units.json` — Cambodia province → district → commune → village lookup (generated from `data/provinces/*.json`)
- `prisma/` — schema and migrations (`0001_init` is applied)
- `DEPLOY.md` — deployment steps

## Conventions
- All user-visible text is bilingual. Use the `B(en, km)` helper, which reads the current language at call time.
- Dates are stored as text `YYYY-MM-DD`. Academic years use `YYYY-YYYY`.
- Student IDs and class names must be unique (class names case-insensitive). Usernames are case-insensitive.
- Validation: reject bad input on `change` with `rejectInput()`. Monthly scores are 0 or more. Rule divisors are greater than 0. Months are 1–12.

## Sensitive data — do not commit or deploy
- `.env` holds the real `DATABASE_URL`. Never print it, never paste it into chat, never commit it. `.env.example` is the template.
- `d:\Myschool\students_import.csv` contains real children's names. It lives outside this repo and must never be deployed or committed.
- Test students are named `Test K1A-01` … `Test K1B-10` (classes K1A and K1B). Use placeholder names only. Remove them only when the user asks.

## Git
- Work is on branch `school-system-update`. Remote: `https://github.com/thimsin79-bot/studentmanagment.git`.
- Commit or push only when the user asks. Pushing is blocked until the user signs in to GitHub themselves; never enter credentials for them.
- Commit messages end with: `Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`
- PR descriptions end with: `🤖 Generated with [Claude Code](https://claude.com/claude-code)`

## Known issues
- **Dev server renders a blank page** at http://localhost:3000. The same code works with `npm run build` + `npm start`. Checked so far: `cacheComponents` off, webpack instead of Turbopack, and the page effect never runs in the browser. Cause not found. Try a fresh browser profile without extensions, or delete `.next`, before deeper changes.
- The student CRUD (search, edit, save) was verified in production mode. Delete was not verified.

## Status
- Stage 1 done: database connected and `0001_init` applied.
- Stage 2 not started: server API, login with sessions, and moving data from `localStorage` to the database (see the plan in `.claude/plans`).
