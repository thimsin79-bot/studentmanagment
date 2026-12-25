# Deploy structure (school-app)

Deploy only the `school-app/` folder. Do not deploy the folders above it.

## Folder order

| # | Path | Deploy? | Purpose |
|---|------|---------|---------|
| 1 | `app/` | Yes | Next.js pages and styles (`page.js`, `layout.js`, `globals.css`) |
| 2 | `lib/` | Yes | Application logic (`schoolApp.js`) |
| 3 | `data/admin-units.json` | Yes | Province, district, commune and village names (NCDD gazetteer) |
| 4 | `data/provinces/`, `data/provinces.json` | No | Source files the lookup was built from; keep for reference |
| 5 | `public/` | Yes | Static files served as-is |
| 6 | `next.config.mjs`, `jsconfig.json`, `package.json`, `package-lock.json` | Yes | Build and dependency settings |
| 7 | `node_modules/`, `.next/` | No | Generated on the build machine |
| 8 | `.git/`, `AGENTS.md`, `README.md`, `DEPLOY.md` | No | Project notes, not needed at runtime |

Outside `school-app/`:

| Path | Deploy? | Why |
|------|---------|-----|
| `students_import.csv` | **Never** | Contains children's names |
| `index.html` | No | Old single-file version, kept as reference |

## Steps

1. `npm ci` (installs the locked versions from `package-lock.json`)
2. `npm run build` (must finish with no errors)
3. Deploy the output for the chosen host. Run `npm start` on a Node server, or use a host that supports Next.js.

## Before going live

- All data is stored in each browser's local storage. There is no shared database, so data does not sync between computers.
- Passwords are hashed with unsalted SHA-256 in the browser. This is not secure for real use.
- Anyone with access to a browser's local storage can read that browser's school data.
