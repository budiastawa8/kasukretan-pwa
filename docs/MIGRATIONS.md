# Migrasi database (Turso)

Aplikasi PWA hanya memakai **satu database**, yaitu Turso (libSQL/SQLite di cloud). Klien browser tidak menyimpan database lokal, jadi migrasi dijalankan di sisi server.

| | Nilai |
|---|-------|
| Engine | libSQL (Turso) |
| **Sumber tunggal perubahan skema** | `server/migrations.ts` (daftar `MIGRATIONS` bernomor) |
| Pencatat migrasi | tabel `schema_migrations` di setiap database |
| Dijalankan oleh | runtime API (`server/ensure-migrations.ts`, dari `server/handler.ts`) **dan** `npm run db:init` / `db:import` |
| Baseline beku | `src/lib/db/schema.sql` + `src/lib/db/migrations.ts` (warisan desktop) — hanya untuk database baru |
| Inisialisasi database baru | `npm run db:init -- --env=<file-env-desa>` |

## Cara kerja

```
database baru (db:init / db:import)   : schema.sql → migrasi desktop lama → seed → MIGRATIONS
database desa yang berjalan (runtime) :                                          MIGRATIONS
```

Database desa yang sudah berjalan **tidak pernah** menjalankan `schema.sql` maupun `src/lib/db/migrations.ts` lagi. Karena itu kedua berkas itu dibekukan: test `server/migrations.test.ts` gagal bila isinya berubah.

Saat runtime, satu `SELECT id FROM schema_migrations` sudah cukup untuk tahu skema mutakhir. Migrasi yang belum tercatat dijalankan berurutan, lalu dicatat.

## Prinsip

1. **Hanya menambah di akhir.** Entri `MIGRATIONS` yang sudah ada tidak diubah atau diurutkan ulang. Id berformat `NNNN-nama-singkat`.
2. **Tetap idempoten.** Cek tabel/kolom dulu (`ensureColumn`, `CREATE ... IF NOT EXISTS`). Restore berkas `.db` lama menjalankan ulang migrasi yang belum tercatat di berkas itu, dan database tanpa tabel `schema_migrations` menjalankan semuanya.
3. **Klien tidak ikut migrasi.** Tidak ada migrasi di browser.
4. **Seed dan data awal aman diulang.** Klasifikasi krama dan akun admin awal hanya dibuat jika belum ada.

## Menambah migrasi baru

1. Tulis fungsi `async (db: MigrationDb) => { ... }` di `server/migrations.ts`, idempoten.
2. Tambahkan `{ id: "0003-nama-singkat", up: fungsiAnda }` di **akhir** `MIGRATIONS`.
3. Jangan ubah `schema.sql` atau `src/lib/db/migrations.ts`.
4. `npm test` — test paritas memastikan database baru dan database lama berakhir dengan skema yang sama. Tambahkan test khusus bila migrasi mengubah data.
5. Untuk database yang sudah berisi data, uji dulu di salinan database (`npm run db:export` lalu `db:import` ke database uji) sebelum deploy ke desa.

## Riwayat migrasi

| Id | Isi |
|----|-----|
| `0001-cloud-baseline` | Isi `ensure-migrations.ts` lama: kolom Tim Bantuan, kartu petugas, cek tunggakan publik, Balu Ngempu, `nomor_kartu_norm`, portal krama, Punia/Dana Kerjasama, jejak hapus pembayaran, plafon dan akun Dana Tim Bantuan |
| `0002-paritas-skema-desktop` | Objek yang dulu hanya dibuat migrasi desktop saat `db:init`: setoran petugas, kolom pos/biaya admin Pemasih, `app_sync_meta`, `ringkasan_cache`, dan indeks laporan. Menyusulkan database desa yang diimpor sebelum objek itu ada |

## Impor data dari aplikasi desktop

Berkas `kasukretan.db` dari aplikasi desktop lama dapat diimpor dengan `npm run db:import -- "<berkas>.db" --env=<file-env-desa>`. Impor ini menyalin data ke Turso lalu menjalankan baseline dan semua `MIGRATIONS`. Skrip impor menolak menimpa database yang sudah berisi data kecuali dengan `--force`. Lihat [PANDUAN-PROYEK-DESA-BARU.md](./PANDUAN-PROYEK-DESA-BARU.md) bagian 6b.
