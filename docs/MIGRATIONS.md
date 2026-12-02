# Migrasi database (Turso)

Aplikasi PWA hanya memakai **satu database**, yaitu Turso (libSQL/SQLite di cloud). Klien browser tidak menyimpan database lokal, jadi migrasi dijalankan di sisi server.

| | Nilai |
|---|-------|
| Engine | libSQL (Turso) |
| Penanggung jawab migrasi | `server/ensure-migrations.ts` |
| Dipanggil dari | `server/handler.ts`, sebelum request yang membutuhkan skema terbaru diproses |
| Skema referensi | `src/lib/db/schema.sql` |
| Inisialisasi database baru | `npm run db:init -- --env=<file-env-desa>` |

## Prinsip

1. **Migrasi idempoten.** Aman dijalankan berulang. Cek keberadaan tabel atau kolom dulu (`PRAGMA table_info(...)`) sebelum `ALTER TABLE` atau `CREATE TABLE`.
2. **Dijalankan sekali per proses.** `ensureServerMigrations()` menyimpan promise-nya, sehingga tidak dijalankan ulang untuk setiap request.
3. **Klien tidak ikut migrasi.** Kolom atau tabel baru harus ditambahkan di sisi server. Tidak ada migrasi di browser.
4. **Seed dan data awal aman diulang.** Klasifikasi krama (Mipil, Krama Tamiu, Tamiu) dan akun admin awal hanya dibuat jika belum ada.

## Menambah migrasi baru

1. Tambahkan fungsi migrasi di `server/ensure-migrations.ts`. Gunakan `tableHasColumn(...)` atau pengecekan serupa agar idempoten.
2. Panggil fungsi tersebut dari `ensureServerMigrations()`.
3. Perbarui `src/lib/db/schema.sql` agar skema referensi tetap sesuai.
4. Tambahkan test di `server/ensure-migrations.test.ts`.
5. Untuk database yang sudah berisi data, uji dulu di salinan database (`npm run db:export` lalu `db:import` ke database uji) sebelum deploy ke desa.

## Impor data dari aplikasi desktop

Berkas `kasukretan.db` dari aplikasi desktop lama dapat diimpor dengan `npm run db:import -- "<berkas>.db" --env=<file-env-desa>`. Impor ini menyalin data ke Turso. Skrip impor menolak menimpa database yang sudah berisi data kecuali dengan `--force`. Lihat [PANDUAN-PROYEK-DESA-BARU.md](./PANDUAN-PROYEK-DESA-BARU.md) bagian 6b.
