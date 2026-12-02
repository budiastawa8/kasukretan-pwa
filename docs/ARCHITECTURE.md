# Arsitektur Kasukretan Krama (PWA)

Ringkasan teknis untuk pengembang dan pengelola instalasi.

## Gambaran

```
HP / laptop staf & petugas ──HTTPS──> Vercel (SPA React + PWA + /api) ──> Turso (libSQL / SQLite di cloud)
```

- **Frontend:** React + Vite, dipasang sebagai PWA (service worker, manifest, pemberitahuan versi baru).
- **Backend:** satu fungsi Vercel `api/index.ts` → `server/handler.ts` (Node). Region `sin1` (Singapura), diatur di `vercel.json`.
- **Database:** Turso (libSQL). Satu desa = satu database Turso dan satu proyek Vercel.
- **Klien tidak membawa SQLite lokal.** Semua query dikirim ke API (`/api/sql/select`, `/api/sql/select-batch`, `/api/sql/execute`) dan dijalankan di server.

## Struktur kode

| Lokasi | Isi |
|--------|-----|
| `api/index.ts` | Entry point fungsi Vercel |
| `server/handler.ts` | Router API: auth, SQL, restore/backup admin, scan KK/KTP, setoran petugas, sinkron portal |
| `server/auth.ts`, `server/portal-auth.ts` | Login staf (JWT), login portal krama (nomor kartu + PIN) |
| `server/policy.ts` | Aturan RBAC per peran; SQL dicek di server sebelum dijalankan |
| `server/db.ts`, `server/sql-convert.ts` | Koneksi Turso dan konversi parameter SQL |
| `server/migrations.ts`, `server/ensure-migrations.ts` | Daftar migrasi bernomor dan pemanggilnya saat runtime (lihat [MIGRATIONS.md](./MIGRATIONS.md)) |
| `server/kk-scan.ts`, `server/ktp-scan.ts`, `server/openrouter-vision.ts` | Baca foto KK/KTP dengan model vision (OpenRouter) |
| `server/setoran-ingat.ts`, `server/fonnte.ts` | Pengingat setoran ke petugas via WhatsApp (opsional) |
| `server/publik-cek-tunggakan.ts`, `server/publik-cek-petugas.ts` | Endpoint halaman publik |
| `src/pages/` | Halaman: dashboard, krama, paturunan, dudukan, keuangan, laporan, master, pengaturan, pengumpulan, portal |
| `src/components/` | Komponen UI per modul |
| `src/lib/staff-api.ts`, `src/lib/db/database.ts` | Klien API staf: login, `select` / `execute` / `batch` (transaksi atomik) ke `/api/sql/*` |
| `src/lib/services/` | Logika domain (krama, paturunan, dudukan, keuangan, laporan) |
| `src/lib/auth-roles.ts` | Hak akses peran di sisi klien (menu dan route guard) |
| `src/lib/*-pdf.ts`, `src/lib/laporan-*.ts` | Pembuatan PDF (pdf-lib). Lihat [PDF.md](./PDF.md) |
| `src/lib/petugas-payment-outbox.ts` | Antrean pembayaran petugas saat offline (IndexedDB) |
| `src/lib/db/schema.sql` | Skema baseline beku untuk database baru |
| `mobile/petugas/` | Shell Capacitor (APK petugas). Lihat [PETUGAS-APK.md](./PETUGAS-APK.md) |
| `scripts/` | `db:init`, `db:import`, `db:export`, `backup` / `backup:buka` ([BACKUP.md](./BACKUP.md)), `check-turso`, smoke test API |
| `.github/workflows/` | CI (typecheck + test + build) dan backup harian terjadwal |

## Peran pengguna

| Peran | Hak |
|-------|-----|
| `admin` | Semua hak: master data, pengguna, backup/restore, portal krama |
| `operator` | Tambah, ubah, dan hapus krama; cetak surat dan kartu |
| `keuangan` | Ubah krama (tanpa hapus); paturunan, dudukan, keuangan |
| `prajuru` | Hanya melihat laporan |
| `petugas` | Pengumpulan pembayaran di lapangan (paturunan, dudukan, dana lain) |

Peran lama `viewer` otomatis dinormalisasi menjadi `prajuru` (`src/lib/auth-roles.ts`).

Pemeriksaan hak dilakukan di dua tempat:
- **Server** (`server/policy.ts`): menolak SQL yang tidak diizinkan untuk peran tersebut.
- **Klien** (`src/lib/auth-roles.ts`): menyembunyikan menu dan membatasi route. Ini hanya kenyamanan tampilan, bukan batas keamanan.

## Alur keuangan penting

1. Pembayaran paturunan dan dudukan dicatat ke tabel pembayaran dan langsung tampil di **Keuangan → Buku Kas** pada akun yang dipilih.
2. Pembayaran oleh petugas masuk sebagai setoran yang belum disetor sampai bendahara menerimanya.
3. Transfer antar akun, pemasukan, dan pengeluaran dicatat di modul Keuangan.

## Pengujian dan build

- `npm test` menjalankan unit test (Vitest).
- `npm run build` menjalankan pengecekan tipe (`tsc`), pengecekan tipe server (`tsconfig.server.json`), dan build Vite.
- `npx tsx scripts/smoke-api.ts <url> <password-admin>` menguji API dan RBAC pada server lokal. Jangan dijalankan ke produksi karena membuat dan menghapus akun uji.
- `npx tsx scripts/smoke-restore.ts <url> <password-admin>` menguji alur restore pada server lokal.
