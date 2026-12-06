# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Kasukretan Krama: a PWA for Balinese *desa adat* (customary village) administration — member registry (Krama Mipil / Krama Tamiu / Tamiu), dues (paturunan, dudukan), cash books, ILIKITA letters, member cards and PDF reports. It was migrated from an Electron desktop app (`kasukretan-new`); much domain code is shared with it.

All UI text, comments, commit messages and docs are in **Bahasa Indonesia** — keep it that way. Domain terms (Pipil, Pemasih, Pengarep, NPK, NIKA, Banjar/Tempek, Paturunan, Dudukan…) are defined in `docs/domain-glossary.md`.

## Commands

```powershell
npm run dev            # API (tsx, port 3001) + Vite (port 1420, proxies /api → 3001)
npm test               # vitest run (src/**/*.test.ts, server/**/*.test.ts)
npx vitest run server/policy-roles.test.ts   # single file
npx vitest run -t "nama test"                # single test by name
npm run typecheck      # tsc (client) + tsc -p tsconfig.server.json (server)
npm run build          # typecheck + vite build → dist/
npm run db:init        # create/upgrade schema + seed (admin/admin123, forced password change)
npm run db:import -- "<file>.db" [--env=.env.turso] [--force]
npm run db:export -- [--env=.env.turso]
```

- Env loading (`scripts/load-env.ts`): `--env=<file>` wins over `.env.local`, which wins over `.env`. dotenv never overrides variables already set in the process, so you can pass `TURSO_DATABASE_URL=file:./data/kasukretan.db` / `JWT_SECRET=…` inline for a throwaway local run. `data/`, `backup/`, `*.db`, `.env*` are git-ignored.
- `scripts/smoke-api.ts` / `smoke-restore.ts` create and delete users — local server only, never production.
- CI (`.github/workflows/ci.yml`) runs typecheck, tests and build. **Every push to `main` auto-deploys to Vercel production** (one Vercel project + one Turso DB per village), so treat pushes as releases.

## Architecture

```
Browser/PWA ──HTTPS──> Vercel function api/index.ts → server/handler.ts ──> Turso (libSQL)
```

**SQL is written on the client, authorized on the server.** Business logic lives in `src/lib/services/*` and builds raw SQL; `src/lib/db/database.ts` (`Database`) sends it to `/api/sql/select`, `/sql/select-batch`, `/sql/execute`, `/sql/batch` via `src/lib/staff-api.ts`. The server runs every statement through `authorizeSql(role, sql)` in `server/policy.ts` before executing. Consequences:

- Any new table, or a new write path for a role, needs a matching rule in `server/policy.ts` and a test in `server/policy*.test.ts`. Hidden menus/route guards in `src/lib/auth-roles.ts` are UX only, not security.
- The policy is regex-based on comment/string-stripped SQL (`stripSql`). Non-admins may not send multiple statements, mention `password_hash`, or `SELECT *` / `alias.*` from secret tables (`user`, `petugas_akun`, `krama_portal`) — always list columns explicitly on those tables.
- Role `petugas` (field collector) may only INSERT/DELETE its own unsettled payments in `paturunan_pembayaran`, `dudukan_pembayaran`, `penerimaan_dana_lain`; each row is checked in `server/petugas-guard.ts`, and petugas writes are rejected inside `/sql/batch`.
- Multi-statement writes that must be atomic (financial operations) go through `db.batch([...])`, which runs as one server-side transaction. Do validation/SELECTs first, then send the writes in one batch.
- Some endpoints bypass the SQL channel and use `server/db.ts` directly: auth, portal (`server/portal-*.ts`, card number + PIN), public pages (`server/publik-*.ts`), KK/KTP photo scan via OpenRouter, restore/dump.

Roles: `admin`, `operator`, `keuangan`, `prajuru` (read-only), `petugas`; legacy `viewer` normalizes to `prajuru`. Server and client role logic must stay in sync (`server/policy.ts` ↔ `src/lib/auth-roles.ts`).

### Schema & migrations (see `docs/MIGRATIONS.md`)

- **Single source of schema changes: `server/migrations.ts`** — numbered `MIGRATIONS` list (`NNNN-name`), recorded in table `schema_migrations`, run at API runtime (`server/ensure-migrations.ts`) and by `db:init`/`db:import`. Append only, keep each migration idempotent.
- `src/lib/db/schema.sql` + `src/lib/db/migrations.ts` are a **frozen** baseline used only for brand-new databases; a test fails if they change. Do not edit them.
- `scripts/lib/db-tools.ts` splits `schema.sql` on `;` after stripping comments.

### Frontend

- React 19 + react-router 7 + Tailwind 4 (theme tokens in `src/styles/globals.css`, copper palette). Routes in `src/App.tsx`, nav in `src/components/layout/nav-config.ts`, shell in `AppShell.tsx`.
- Phone vs desktop layout is decided by `useIsPhoneClient()` (JS detection), not Tailwind `md:` breakpoints, so Chrome "desktop site" mode on phones still gets the phone layout. Phone gets a drawer + bottom dock (per-role items in `nav-config.ts`).
- Shared UI in `src/components/ui/` — use `DateInput` (flatpickr, dd/mm/yyyy) rather than `<input type="date">`; `appAlert()` / `await appConfirm()` from `AppDialogHost.tsx` (mounted once in `App.tsx`) rather than `window.alert/confirm`, or `ConfirmDialog` for stateful delete confirmations; `PhoneFilterToggle` to collapse secondary filters on phones; and the `LIST_*` class constants in `list-compact.ts` for dense list pages.
- PDFs are generated client-side with pdf-lib (`src/lib/*-pdf.ts`, shared helpers `pdf-*.ts`); see `docs/PDF.md`.
- Field collectors (`petugas`) can record payments offline: `src/lib/petugas-payment-outbox.ts` queues them in IndexedDB.
- `mobile/petugas/` is a Capacitor Android shell with a native Bluetooth thermal-printer plugin (`docs/PETUGAS-APK.md`).

### Backup & restore

Admin restore (`server/restore.ts`) locks the DB, auto-downloads a pre-restore backup, then replaces all data; locks expire after 30 min. Scheduled encrypted backups of all villages: `npm run backup` / `.github/workflows/backup.yml` and local `npm run backup:lokal` — see `docs/BACKUP.md`.

## Response Style
- Jawab dengan sangat singkat, padat, dan langsung ke intinya.
- Hindari basa-basi pembuka maupun penutup.
- Jangan jelaskan kode secara panjang lebar kecuali diminta secara eksplisit.
- Langsung eksekusi perubahan kode atau tampilkan potongan kode yang relevan saja.

