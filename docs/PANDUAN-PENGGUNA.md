# Panduan Pengguna — Kasukretan Krama (PWA)

Panduan referensi cepat untuk staf desa adat, petugas lapangan, dan krama. Untuk langkah demi langkah, lihat [TUTORIAL-PENGGUNA.md](./TUTORIAL-PENGGUNA.md).

---

## 1. Tentang aplikasi

Kasukretan Krama membantu pengelolaan:

- **Krama** — Krama Mipil, Krama Tamiu, dan Tamiu (pemasih)
- **Paturunan** — iuran krama mipil
- **Dudukan** — iuran bulanan krama tamiu dan tamiu
- **Keuangan** — buku kas, transfer, pemasukan, pengeluaran
- **Laporan dan surat** — rekap, tunggakan, surat resmi

Aplikasi diakses lewat browser dan bisa dipasang di layar utama HP. Data tersimpan di cloud, sehingga semua staf melihat data yang sama. **Koneksi internet diperlukan.** Pengecualian: pembayaran yang dicatat petugas lapangan disimpan sementara di HP dan dikirim otomatis saat koneksi kembali.

### Tiga bagian aplikasi

| Bagian | Dipakai oleh | Alamat | Keterangan |
|--------|--------------|--------|------------|
| **Aplikasi staf** | Admin, operator, keuangan, prajuru | `https://<nama-proyek>.vercel.app` | Operasional utama |
| **Pengumpulan** | Petugas lapangan | sama dengan aplikasi staf, atau APK *Kasukretan Petugas* | Catat pembayaran di lapangan |
| **Portal krama** | Krama | `https://<nama-proyek>.vercel.app/portal/login` | Lihat kartu dan tunggakan sendiri, baca saja |

---

## 2. Login dan peran

### Login

1. Buka alamat aplikasi, lalu masukkan **username** dan **password**.
2. Jika akun baru atau password masih bawaan, aplikasi meminta **ganti password** terlebih dahulu.
3. Setelah login, menu yang tampil mengikuti peran akun Anda.

Ubah password Anda sendiri di **Pengaturan → Akun**.

### Peran

| Peran | Boleh | Tidak boleh |
|-------|-------|-------------|
| **Administrator** | Semua fitur, termasuk master data, pengguna, backup dan restore, PIN portal krama | — |
| **Operator** | Tambah, ubah, dan hapus krama; cetak surat dan kartu; lihat laporan | Paturunan, dudukan, keuangan, master data |
| **Keuangan** | Ubah data krama (tanpa hapus); paturunan, dudukan, keuangan; lihat laporan | Hapus krama, master data |
| **Prajuru** | Lihat laporan | Mengubah data apa pun |
| **Petugas Lapangan** | Pengumpulan: catat pembayaran paturunan, dudukan, dan dana lain di wilayah banjarnya | Menu staf lainnya |

Hak akses ditegakkan di server, bukan hanya disembunyikan di menu.

---

## 3. Menu utama (aplikasi staf)

| Menu | Fungsi |
|------|--------|
| **Dashboard** | Ringkasan krama, komposisi banjar, dan menu cepat |
| **Krama Mipil** | Daftar, tambah, ubah, cetak, dan nonaktifkan krama mipil |
| **Krama Tamiu & Tamiu** | Daftar pemasih, halaman **Perhatian** (masa berlaku habis atau tidak aktif) |
| **Paturunan** | Iuran dan pembayaran krama mipil |
| **Dudukan** | Tagihan dan pembayaran bulanan pemasih, tunggakan, keringanan |
| **Keuangan** | Buku kas, transfer, pemasukan, pengeluaran, plafon dana dudukan, setoran petugas |
| **Lembaga/Badan** | Data lembaga dan surat mautsaha adat (IPMA) |
| **Laporan** | Pintu masuk semua laporan dan surat |
| **Master Data** | Wilayah, jenis krama, ILIKITA & masa berlaku, profil desa, tim kasukretan, keuangan, impor/ekspor |
| **Pengaturan** | Umum, Akun, Database, Pengguna, Portal Krama |

Menu yang tidak sesuai peran Anda tidak tampil.

---

## 4. Setup pertama kali

Urutan yang disarankan:

1. **Pengaturan → Umum** — isi kode kabupaten (2 digit), kecamatan (2 digit), dan desa adat (4 digit). Pastikan status **Siap terbit nomor kartu**.
2. **Master Data → Profil Desa** — logo desa, prajuru, dan ketentuan desa.
3. **Master Data → Wilayah** — buat banjar (kode 2 digit), lalu tempek, lalu arahan.
4. **Master Data → Jenis Krama** — jenis krama mipil (persen paturunan), jenis krama tamiu dan tamiu (nominal dudukan).
5. **Master Data → Keuangan** — akun kas paturunan dan dudukan.
6. **Master Data → Tim Kasukretan** — petugas lapangan per banjar (jika memakai petugas).
7. Input krama atau impor dari Excel.
8. **Paturunan** dan **Dudukan** — atur iuran dan mulai mencatat pembayaran.

> **Penting:** kode wilayah **tidak bisa diubah** setelah ada krama terdaftar. Isi dengan benar sejak awal.

---

## 5. Krama

- **Nomor kartu** terbit otomatis saat krama disimpan, berdasarkan kode wilayah dan banjar. Format nomor mipil: kabupaten (2) + kecamatan (2) + desa adat (4) + kode banjar (2) + urut (4).
- **Scan foto KK dan KTP** mengisi data anggota secara otomatis. Staf wajib memeriksa hasilnya sebelum disimpan. Fitur ini membutuhkan konfigurasi AI (OpenRouter). Jika tidak dikonfigurasi, aplikasi memakai OCR di perangkat.
- **Cetak**: pipil, kartu krama (dengan QR untuk pengumpulan petugas), kartu pemasih, dan jadwal dudukan untuk pemasih.
- **Nonaktifkan** krama yang meninggal atau pindah. Krama nonaktif dapat diaktifkan kembali dari tab **Nonaktif**.
- **Pengarep** (kepala krama mipil) dan **Pengajeg** (kepala krama pemasih) dipilih dari anggota keluarga.

---

## 6. Paturunan dan Dudukan

**Paturunan:** tagihan = nominal iuran × persen jenis krama mipil. Pembayaran bisa berupa wajib atau punia.

**Dudukan:** tagihan bulanan pemasih. Aturan mulai tagihan:

- Pencatatan **sebelum 1 Juni 2026**: tagihan mulai bulan kalender berikutnya.
- Pencatatan **mulai 1 Juni 2026**: tagihan mulai 7 hari setelah tanggal pencatatan.

Tab **Tunggakan** menampilkan sisa tagihan lintas bulan. Dari daftar tunggakan, tombol WhatsApp membuka dialog pengingat. Pesan disalin, lalu dikirim manual lewat WhatsApp Web atau aplikasi WhatsApp. Aplikasi tidak mengirim pesan otomatis.

**Keringanan:** pengurangan tagihan dengan alasan. Dicatat dari dialog pembayaran. Peninjauan lewat **Laporan → Pertimbangan Keringanan**, arsipnya di **Laporan → Audit Keringanan**.

---

## 7. Keuangan

- **Buku Kas**: saldo per akun dan mutasinya. Pembayaran paturunan dan dudukan tercatat otomatis.
- **Transfer**: pindahkan saldo antar akun kas.
- **Pemasukan**: donasi, bantuan, atau pemasukan lain.
- **Pengeluaran**: biaya operasional dengan pos biaya dan akun sumber.
- **Plafon dana dudukan**: alokasi dana dudukan per periode.
- **Setoran petugas**: pembayaran yang dicatat petugas harus disetor ke bendahara. Jika setoran telat, aplikasi menampilkan peringatan dan dapat mengirim pengingat ke petugas (jika layanan WhatsApp dikonfigurasi).

---

## 8. Petugas lapangan (Pengumpulan)

1. Login dengan akun ber-peran **petugas**. Akun ini dibuat admin di **Pengaturan → Pengguna** dan dihubungkan ke nama di **Tim Kasukretan**.
2. Setelah login, aplikasi membuka halaman **Pengumpulan**.
3. Pilih jenis pembayaran: **Paturunan**, **Dudukan**, atau dana lain.
4. Cari krama dengan nama atau nomor kartu, atau **scan QR kartu**.
5. Catat pembayaran. Jika koneksi terputus, pembayaran tersimpan di HP dan dikirim otomatis saat online.
6. Opsional: cetak struk. Di Chrome Android atau APK *Kasukretan Petugas*, struk dicetak lewat Bluetooth ke printer thermal.

Uang yang sudah dikumpulkan tampil sebagai **belum disetor**. Serahkan ke bendahara, lalu setoran dicatat di Keuangan.

Lihat [PETUGAS-APK.md](./PETUGAS-APK.md) untuk pemasangan APK petugas.

---

## 9. Portal krama

Portal dipakai krama untuk melihat data sendiri. Portal **hanya baca**; pembayaran tetap dicatat oleh kantor atau petugas.

1. Admin mengatur PIN krama di **Pengaturan → Portal Krama** (per krama, atau sekaligus untuk banyak krama).
2. Krama login di `/portal/login` dengan **nomor kartu** dan **PIN**. Nomor kartu bisa juga dipindai dari QR kartu.
3. Krama melihat:
   - kartu digital anggota aktif,
   - tunggakan paturunan (krama mipil),
   - tunggakan dudukan (krama pemasih).

---

## 10. Halaman publik

Tidak perlu login:

- **Cek tunggakan paturunan** (`/cek-tunggakan-paturunan`): krama mengecek tunggakannya dengan nomor kartu atau nama.
- **Verifikasi kartu petugas** (`/cek-petugas`): memastikan seseorang adalah petugas Tim Kasukretan yang sah, dengan memasukkan nomor anggota petugas.

---

## 11. Database, backup, dan restore

Semua tindakan di bagian ini dilakukan admin di **Pengaturan → Database**.

- **Backup**: unduh salinan database dalam berkas `.db`. Aplikasi juga mengingatkan backup bulanan.
- **Restore**: memulihkan data dari berkas `.db`. Aplikasi memeriksa berkas dan menampilkan ringkasannya (nama desa, jumlah krama, akun admin). Anda perlu mengisi password admin dan mengetik `RESTORE`.

> **Restore menimpa seluruh data cloud** (krama, keuangan, dan akun pengguna). Sebelum restore, aplikasi otomatis mengunduh backup data saat ini (`…-sebelum-restore.db`). Selama restore, staf lain tidak bisa mengubah data. Jika restore terhenti, kunci tertinggal akan kedaluwarsa otomatis setelah 30 menit.

Simpan backup di tempat aman. Berkas berisi data pribadi krama.

---

## 12. Pertanyaan umum

**Login gagal.** Periksa username dan password. Admin dapat memeriksa status akun di **Pengaturan → Pengguna**.

**Nomor kartu tidak muncul.** Pastikan kode wilayah di **Pengaturan → Umum** sudah lengkap (status **Siap terbit nomor kartu**), dan banjar, tempek, serta arahan sudah dibuat.

**Tombol tambah, ubah, atau bayar tidak ada.** Peran Anda tidak memiliki hak tersebut. Minta admin mengubah peran jika diperlukan.

**Petugas: pembayaran belum terkirim.** Periksa koneksi. Pembayaran yang tertunda ada di antrean dan dikirim otomatis saat online.

**Pemasangan di HP.** Android (Chrome): menu ⋮ → **Instal aplikasi**. iPhone (Safari): **Bagikan** → **Tambah ke Layar Utama**.

---

## 13. Dokumen terkait

| Dokumen | Isi |
|---------|-----|
| [TUTORIAL-PENGGUNA.md](./TUTORIAL-PENGGUNA.md) | Panduan langkah demi langkah |
| [PETUGAS-APK.md](./PETUGAS-APK.md) | Pemasangan APK petugas lapangan |
| [PANDUAN-PROYEK-DESA-BARU.md](./PANDUAN-PROYEK-DESA-BARU.md) | Menyiapkan instalasi untuk desa adat baru |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Ringkasan teknis |
| [domain-glossary.md](./domain-glossary.md) | Istilah domain |

---

*Kasukretan Krama — Panduan Pengguna. Sesuaikan kebijakan operasional dengan adat dan keputusan pengurus desa adat Anda.*
