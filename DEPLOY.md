# Deploy guide (school-app)

Deploy only the `school-app/` folder. Do not deploy the folders above it.

## What to deploy

| Path | Deploy? | Purpose |
|------|---------|---------|
| `app/` | Yes | Next.js pages and styles (`page.js`, `layout.js`, `globals.css`) |
| `lib/` | Yes | Application logic (`schoolApp.js`, `db.js`) |
| `data/admin-units.json` | Yes | Province, district, commune and village names (NCDD gazetteer) |
| `prisma/`, `prisma.config.ts` | Yes | Database schema and migrations |
| `public/` | Yes | Static files served as-is |
| `next.config.mjs`, `jsconfig.json`, `package.json`, `package-lock.json` | Yes | Build and dependency settings |
| `data/provinces/`, `data/provinces.json` | No | Source files the lookup was built from |
| `node_modules/`, `.next/`, `generated/` | No | Generated on the build machine |
| `.env` | **Never** | Contains the database password. Set it as an environment variable on the host instead |
| `.git/`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `DEPLOY.md`, `dev.log` | No | Project notes and logs, not needed at runtime |

Outside `school-app/`:

| Path | Deploy? | Why |
|------|---------|-----|
| `students_import.csv` | **Never** | Contains children's names |
| `index.html` | No | Old single-file version, kept as reference |

## Environment variables

Set these on the host. Do not put them in a file that is committed.

| Name | Value |
|------|-------|
| `DATABASE_URL` | The PostgreSQL connection string for the Prisma Postgres database (starts with `postgres://`). Copy it from the Prisma console. Never paste it into chat or commit it |

`.env.example` shows the format. The real `.env` is only for local use.

## Steps

1. Install the locked dependencies: `npm ci`
2. Create the database tables on the database: `npm run db:migrate`
   (applies every migration in `prisma/migrations/`; safe to run again)
3. Check the migration state: `npm run db:status` should say "Database schema is up to date"
4. Build: `npm run build` (must finish with no errors; it also runs `prisma generate`)
5. Start: `npm start` on a Node server, or let a Next.js host run the build for you. Set `DATABASE_URL` first.

Run steps 2–5 again after each change to `prisma/schema.prisma`.

## Current limits

- **Data is still saved in each browser** (`localStorage`). The database is connected and its tables exist, but the app does not read or write them yet. Data does not sync between computers, and a deployed site starts empty on each new browser.
- **Passwords are hashed with unsalted SHA-256 in the browser.** This is not secure for real use. The planned server login (see `CLAUDE.md`) replaces it.
- Anyone with access to a browser's local storage can read that browser's school data.
- The development server (`npm run dev`) shows a blank page on this machine. The production build (`npm run build` then `npm start`) works.

## Hosting

Host not chosen yet. Record the choice here when made, along with the steps needed to set `DATABASE_URL` on it.
