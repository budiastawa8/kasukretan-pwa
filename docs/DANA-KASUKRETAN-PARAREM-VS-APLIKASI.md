# Jenis Dana Kasukretan: Pararem vs Aplikasi

Sumber: Pararem Kasukretan Krama Desa Adat Tegalbadeng Kauh (2025), Bab VIII–X (Pasal 17–26).
Pencocokan dibuat dari membaca kode, bukan dari menjalankan aplikasi.

## Pemetaan jenis dana

| Jenis dana (Pasal 17) | Dikenakan kepada | Pembukuan di aplikasi |
|---|---|---|
| Paturunan/Peson-peson | Pangarep sepaon Krama Adat (wajib, bulanan) | Dana Paturunan (`kas_paturunan`) |
| Dudukan | Krama Tamiu dan Tamiu (wajib, bulanan) | Dana Dudukan (`kas_dudukan`) |
| Punia Kasukretan | Semua krama, lembaga, usaha (sukarela) | **Dana Kasukretan Lainnya**, pos "Punia Kasukretan" |
| Dana Kerjasama | Lembaga/usaha, sesuai perjanjian | **Dana Kasukretan Lainnya**, pos "Dana Kerjasama Kasukretan" |
| Dana Sewa/Penanjungbatu | Pemakai fasilitas desa adat | **Dana Kasukretan Lainnya**, pos "Dana Sewa" |

Keputusan desain: Punia, Dana Kerjasama, dan Dana Sewa dibukukan bersama dalam satu pembukuan khusus,
**Dana Kasukretan Lainnya**, dan dibedakan lewat pos pemasukan. Biaya administrasi kartu (Pasal 9–10)
juga masuk ke pembukuan ini lewat pos "Biaya Administrasi Pemasih".

## Alokasi pemanfaatan (Pasal 25)

5% perawatan sistem dan administrasi, 30% operasional Tim, 5% Sipanduberadat, 60% Kas Desa Adat (Dana Pembangunan).
Di aplikasi: `DEFAULT_ALOKASI_POS` di `src/lib/services/kas-dudukan-alokasi.ts`.

## Keputusan desain tambahan

- **Dana Paturunan sengaja tidak ikut plafon alokasi** 30/5/5/60%, karena peruntukan Paturunan berbeda dengan dana lainnya.
  Plafon hanya berlaku untuk Dana Dudukan, Dana Kasukretan Lainnya, dan Dana Tim Bantuan.

- **Tarif Dana Kerjasama tidak divalidasi di aplikasi.** Besarannya mengikuti perjanjian tertulis dan Keputusan Bandesa
  masing-masing desa (Pasal 20 ayat 2 membolehkan penyesuaian tahunan). Aplikasi hanya mencatat penerimaan, lengkap dengan
  nama mitra dan keterangan. Bila desa ingin laporan per jenis kerjasama, tambahkan pos pemasukan baru di Master Keuangan
  (belum diperiksa apakah bisa tanpa mengubah kode).
- **Dana Tim Bantuan** tidak ada di pararem, tetapi boleh dijalankan berdasarkan Keputusan Bandesa. Fitur ini opsional per desa.
