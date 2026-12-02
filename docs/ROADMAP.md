# Roadmap perbaikan bertahap

Daftar pekerjaan perbaikan aplikasi PWA (Vercel + Turso) — dijalankan bertahap agar aman dan bisa di-review.

## Selesai (Desember 2026)

- [x] **Keamanan baca data rahasia:** peran non-admin tidak bisa membaca hash password/PIN (`SELECT *` pada `user`, `petugas_akun`, `krama_portal` ditolak) — `server/policy.ts`
- [x] **Satu sumber migrasi:** daftar migrasi bernomor `server/migrations.ts` + tabel `schema_migrations`, dipakai runtime dan `db:init`; `schema.sql` dan migrasi desktop lama dibekukan — [MIGRATIONS.md](./MIGRATIONS.md)
- [x] **Transaksi atomik keuangan:** `POST /api/sql/batch` + `db.batch()` untuk pemasukan, pengeluaran, setoran, dan alokasi plafon
- [x] **CI GitHub Actions:** typecheck + unit test + build setiap push/PR ke `main`
- [x] **Backup harian terenkripsi** semua desa ke Cloudflare R2 — [BACKUP.md](./BACKUP.md)
- [x] **Bersih-bersih sisa desktop:** Electron, lisensi/aktivasi, mode LAN, sinkron desktop→cloud, menu klik-kanan kustom, dan ±45 berkas tak terpakai dihapus; `lan-client` diganti nama menjadi `staff-api`
- [x] **Pecah berkas besar:** `KeuanganPage` (1.805 → 285 baris, satu berkas per tab), `DudukanPembayaranDialog` (1.643 → 110; hook + tab Bayar + tab Riwayat), `KramaWizardForm` (2.286 → 163; hook + bagian form + dialog)

## Sebelumnya

- [x] Istilah Kas → Dana (Paturunan/Dudukan)
- [x] Menu Laporan dikelompokkan (hub); tarif ILIKITA di tab kebijakan
- [x] Komponen pembayaran bersama Paturunan & Dudukan; shell impor/ekspor generik
- [x] Pecah `krama.ts` dan helper PDF (tabel kartu, setoran, grid, laporan, layout)
- [x] Isi data krama dari foto KK/KTP (OpenRouter vision atau OCR Tesseract)
- [x] Tampilan HP: form factor, dock per peran, daftar kartu

## Berikutnya

- [ ] **Batasi data pribadi per peran** (NIK, alamat, nomor HP): saat ini semua peran yang login bisa membaca semua tabel krama. Arah jangka panjang: endpoint khusus di server untuk operasi sensitif, bukan SQL mentah dari klien.
- [ ] **CI sebagai penjaga deploy:** proteksi cabang `main` (wajib CI hijau) atau deploy Vercel hanya setelah CI lulus.
- [ ] **Pecah logika `useKramaWizard.tsx`** (±1.700 baris) per urusan — data master/wilayah, anggota keluarga, nonaktif/meninggal, nyada, simpan — saat form Krama berikutnya diubah. Logikanya saling terkait erat, jadi dikerjakan bersama perubahan fitur yang mengujinya.
- [ ] **Skala banyak desa:** tinjau pola satu proyek Vercel + satu database Turso per desa, dan batas paket Hobby (non-komersial).
- [ ] Upgrade `vitest` 3 → versi terbaru (celah di `tinypool`, hanya alat pengembangan).

## Tidak direncanakan diubah

- Pemisahan Mipil vs Pemasih (domain adat)
- Aturan penomoran NPK/NIKA/NRKT
- Alokasi plafon Dana Dudukan
- Format surat per jenis dokumen
