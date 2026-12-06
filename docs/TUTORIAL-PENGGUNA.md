# Tutorial Admin Desa Adat — Kasukretan Krama

Panduan lengkap untuk **admin desa adat**: dari persiapan awal, pekerjaan harian, sampai tutup bulan dan backup. Bahasanya dibuat sederhana, langkahnya berurutan.

> Referensi ringkas per modul: [PANDUAN-PENGGUNA.md](./PANDUAN-PENGGUNA.md) · Istilah adat: [domain-glossary.md](./domain-glossary.md)

---

## Daftar isi

1. [Kenalan dengan aplikasi](#1-kenalan-dengan-aplikasi)
2. [Masuk (login) dan ganti password](#2-masuk-login-dan-ganti-password)
3. [Peran pengguna](#3-peran-pengguna)
4. [Mengenal tampilan dan menu](#4-mengenal-tampilan-dan-menu)
5. [Persiapan awal (sekali saja)](#5-persiapan-awal-sekali-saja)
6. [Dashboard](#6-dashboard)
7. [Krama Mipil (menu Pipil)](#7-krama-mipil-menu-pipil)
8. [Krama Tamiu dan Tamiu (menu Pemasih)](#8-krama-tamiu-dan-tamiu-menu-pemasih)
9. [Paturunan — iuran krama mipil](#9-paturunan--iuran-krama-mipil)
10. [Dudukan — iuran pemasih](#10-dudukan--iuran-pemasih)
11. [Pengumpulan — kerja petugas lapangan](#11-pengumpulan--kerja-petugas-lapangan)
12. [Keuangan](#12-keuangan)
13. [Lembaga dan badan usaha](#13-lembaga-dan-badan-usaha)
14. [Laporan dan surat](#14-laporan-dan-surat)
15. [Impor dan ekspor Excel](#15-impor-dan-ekspor-excel)
16. [Pengaturan, pengguna, dan portal krama](#16-pengaturan-pengguna-dan-portal-krama)
17. [Backup dan restore](#17-backup-dan-restore)
18. [Memasang di HP](#18-memasang-di-hp)
19. [Rutinitas admin](#19-rutinitas-admin)
20. [Jika ada masalah](#20-jika-ada-masalah)
21. [Istilah penting](#21-istilah-penting)

---

## 1. Kenalan dengan aplikasi

Kasukretan Krama adalah aplikasi web untuk mengurus administrasi desa adat:

| Yang diurus | Penjelasan |
|---|---|
| **Data krama** | Krama Mipil, Krama Tamiu, dan Tamiu beserta anggota keluarganya |
| **Iuran** | Paturunan (untuk mipil) dan dudukan (untuk pemasih) |
| **Keuangan** | Buku kas, pemasukan, pengeluaran, transfer, dan setoran petugas |
| **Surat** | Surat keterangan, surat pindah, surat penagihan, ILIKITA |
| **Kartu dan laporan** | Cetak pipil, kartu krama, dan laporan PDF |

Aplikasi dibuka lewat browser (Chrome, Safari, Edge) di komputer atau HP. **Data disimpan di internet (cloud)**, bukan di perangkat, jadi bisa dibuka dari mana saja dan tidak hilang kalau HP rusak.

> Aplikasi butuh internet. Tanpa sinyal, data tidak bisa dibuka atau disimpan. Satu pengecualian: pembayaran yang dicatat petugas lapangan disimpan sementara di HP dan dikirim otomatis saat sinyal kembali.

---

## 2. Masuk (login) dan ganti password

1. Buka alamat aplikasi desa Anda di browser (contoh: `https://nama-desa.vercel.app`).
2. Isi **username** dan **password**, lalu tekan **Masuk**.
3. Pada login pertama (atau setelah password direset), muncul layar **Ganti password**. Isi password baru lalu simpan. Layar ini tidak bisa dilewati.
4. Setelah itu Anda masuk ke **Dashboard**.

**Akun awal:** `admin` dengan password bawaan `admin123`. Segera ganti, dan jangan bagikan password ke orang lain.

**Ganti password kapan saja:** Pengaturan → tab **Akun**.

---

## 3. Peran pengguna

Setiap akun punya satu peran. Peran menentukan menu yang terlihat dan hal yang boleh dilakukan.

| Peran | Untuk siapa | Boleh apa |
|---|---|---|
| **Administrator** | Pengurus utama / kasukretan | Semua hal, termasuk master data, pengguna, backup, restore |
| **Operator** | Staf pencatat data | Tambah/ubah/hapus krama, lihat laporan |
| **Keuangan** | Bendahara | Paturunan, dudukan, keuangan, ubah krama, laporan |
| **Prajuru** | Pengurus yang hanya perlu memantau | Hanya melihat laporan |
| **Petugas Lapangan** | Penagih iuran | Hanya halaman Pengumpulan (banjar yang ditugaskan) |

Tips: beri setiap orang peran **seperlunya saja**. Satu orang, satu akun. Jangan pakai akun admin bersama-sama.

Cara menambah akun: lihat [bagian 16](#16-pengaturan-pengguna-dan-portal-krama).

---

## 4. Mengenal tampilan dan menu

Menu ada di sisi kiri (komputer) atau di bawah dan laci menu (HP). Yang tampil menyesuaikan peran Anda.

```
Dashboard
KRAMA
  Pipil              ← Krama Mipil
  Pemasih            ← Krama Tamiu dan Tamiu
IURAN
  Pengumpulan        ← khusus petugas lapangan
  Rekap & Riwayat    ← khusus petugas lapangan
  Paturunan          ← iuran mipil
  Dudukan            ← iuran pemasih
OPERASIONAL
  Keuangan
  Lembaga
  Laporan
SISTEM
  Master             ← data dasar desa (admin)
  Pengaturan
```

Kebiasaan di seluruh aplikasi:

- **Tanggal** dipilih dari kalender dengan format hari/bulan/tahun.
- Tombol **Hapus** selalu minta konfirmasi dulu.
- Di HP, filter tambahan disembunyikan; tekan tombol filter untuk membukanya.
- Setelah menyimpan, muncul pesan **berhasil disimpan**.

---

## 5. Persiapan awal (sekali saja)

Kerjakan **berurutan**. Jangan loncat, karena langkah berikutnya bergantung pada langkah sebelumnya.

```
Pengaturan › Umum   →  Master (wilayah, jenis, akun)  →  Input krama
        →  Buat iuran  →  Catat pembayaran  →  Laporan
```

### Langkah 1 — Kode wilayah desa

**Pengaturan → tab Umum**

| Isian | Format |
|---|---|
| Kode kabupaten | 2 angka |
| Kode kecamatan | 2 angka |
| Kode desa adat | 4 angka |
| Nama kabupaten, kecamatan, desa adat | Teks |

Simpan, lalu pastikan status berubah menjadi **Siap terbit nomor kartu** dan contoh nomor kartu benar.

> **Penting:** kode wilayah **tidak bisa diubah** setelah ada krama terdaftar, karena menjadi bagian dari nomor kartu. Periksa dua kali sebelum menyimpan.

### Langkah 2 — Profil desa

**Master → tab Profil Desa**

Isi logo desa dan logo MDA, nama Bandesa dan Panyarikan beserta tanda tangannya, alamat, dan kontak desa. Data ini muncul di kop dan tanda tangan semua surat PDF.

### Langkah 3 — Wilayah

**Master → tab Wilayah**

Buat dari yang terbesar: **banjar** (kode 2 angka) → **tempek** di dalam banjar → **arahan** di dalam tempek.

```
Banjar Sukawati (01)
  └─ Tempek Puseh
       ├─ Arahan Utara
       └─ Arahan Selatan
```

### Langkah 4 — Jenis krama dan tarif

**Master → tab Jenis Krama**

- **Jenis Krama Mipil**: nama jenis dan **persen paturunan**. Persen ini yang menentukan besar tagihan paturunan tiap krama.
- **Jenis Krama Tamiu** dan **Jenis Tamiu**: nama jenis dan **nominal dudukan per bulan**.

### Langkah 5 — Masa berlaku dan ketentuan ILIKITA

**Master → tab ILIKITA & Masa Berlaku**

Atur masa berlaku pemasih dan tarif administrasi ILIKITA sesuai awig-awig desa Anda. Riwayat perpanjangan pemasih juga bisa dilihat di sini.

### Langkah 6 — Akun kas dan pos

**Master → tab Akun & Pos**

Buat akun kas sesuai kebutuhan, minimal:

- satu akun **Dana Paturunan** (contoh: Kas Paturunan),
- satu akun **Dana Dudukan** (contoh: Kas Dudukan).

Juga atur **pos pemasukan** dan **pos biaya** untuk pencatatan pemasukan dan pengeluaran. Tanpa akun kas, pembayaran tidak punya tempat tujuan.

> **Warna akun dan jenis transaksi sengaja dibedakan** di halaman Keuangan agar mudah dibaca sekilas. Jangan disamakan.

### Langkah 7 — Tim kasukretan (bila memakai petugas lapangan)

**Master → tab Tim Kasukretan**

Tambahkan nama petugas dan banjar penugasannya. Akun petugas nanti dihubungkan ke nama di sini.

### Langkah 8 — Input data krama

Dua cara: ketik satu per satu ([bagian 7](#7-krama-mipil-menu-pipil)), atau **impor dari Excel** sekaligus ([bagian 15](#15-impor-dan-ekspor-excel)). Untuk desa yang sudah punya data banyak, impor jauh lebih cepat.

### Langkah 9 — Buat iuran paturunan

**Paturunan → Iuran paturunan → Tambah iuran** (lihat [bagian 9](#9-paturunan--iuran-krama-mipil)).

### Langkah 10 — Tambah akun pengguna

Buat akun untuk operator, bendahara, prajuru, dan petugas ([bagian 16](#16-pengaturan-pengguna-dan-portal-krama)).

### Langkah 11 — Backup pertama

**Pengaturan → Database → Unduh backup**. Simpan berkasnya di tempat aman ([bagian 17](#17-backup-dan-restore)).

---

## 6. Dashboard

Halaman pertama setelah login. Gunakan sebagai pembuka kerja harian. Isinya:

- **Jumlah krama aktif** per jenis dan komposisi per banjar. Klik angka untuk membuka daftarnya.
- **Perhatian**: hal yang perlu ditindaklanjuti, misalnya pemasih yang akan habis masa berlakunya, atau data yang belum lengkap (contoh: krama belum diisi jenisnya). Klik item untuk langsung menuju datanya.
- **Kas bulan berjalan**: total pemasukan dan pengeluaran bulan ini.
- **Aktivitas terbaru**: transaksi dan perubahan terakhir.
- Menu cepat ke modul utama.

Informasi kas dan aktivitas hanya tampil untuk peran yang boleh melihat keuangan.

---

## 7. Krama Mipil (menu Pipil)

**Menu: Pipil.** Pipil adalah lembar data satu keluarga krama mipil.

### 7.1 Melihat dan mencari

- Tab **Daftar** menampilkan krama. Pilih **Aktif** atau **Nonaktif** di atas tabel.
- Cari lewat nama atau nomor kartu. Saring dengan banjar → tempek → arahan, dan jenis mipil. (Tempek baru muncul setelah banjar dipilih, arahan setelah tempek dipilih.)
- Klik baris atau tombol **Lihat** untuk membuka detail.
- **Ekspor Excel** menyimpan daftar yang sedang tampil.

### 7.2 Menambah krama baru

1. Tekan **Pipil Baru**.
2. Isi data kepala keluarga, jenis krama mipil, wilayah (banjar, tempek, arahan), alamat, dan nomor WhatsApp.
3. Tambahkan anggota keluarga satu per satu. Tandai satu orang sebagai **Pengarep** (kepala krama).
4. Tekan **Simpan**. Nomor kartu **terbit otomatis**.

> **Foto KK/KTP:** foto Kartu Keluarga atau KTP untuk mengisi data anggota otomatis. **Selalu periksa hasilnya** sebelum menyimpan. Isian khusus adat tetap diisi manual.
>
> Perubahan anggota baru tersimpan setelah menekan **Simpan**.

### 7.3 Detail, cetak, dan surat

Dari halaman detail krama Anda bisa:

- **Edit data krama**,
- mencetak **pipil**, **kartu krama**, dan **kartu paturunan** (pratinjau PDF, lalu cetak atau simpan),
- membuat **Surat Keterangan** atau **Surat Pindah** ([bagian 14](#14-laporan-dan-surat)).

### 7.4 Nonaktifkan dan aktifkan kembali

- Krama yang meninggal atau pindah keluar desa **dinonaktifkan**, bukan dihapus. Riwayat pembayarannya tetap aman.
- Untuk mengaktifkan lagi: buka filter **Nonaktif**, lalu tekan **Aktifkan** pada baris krama.
- **Hapus** hanya untuk data salah input. Hanya admin dan operator yang boleh menghapus krama.

---

## 8. Krama Tamiu dan Tamiu (menu Pemasih)

**Menu: Pemasih.** Pemasih adalah warga pendatang: **Krama Tamiu** (tinggal menetap, ikut dalam pengelolaan desa adat) dan **Tamiu** (tinggal sementara).

### 8.1 Menambah pemasih

1. Tekan tombol tambah, lalu pilih **Krama Tamiu** atau **Tamiu**.
2. Isi jenis, tanggal pencatatan, wilayah, dan kontak.
3. Tambah anggota, tandai **Pengajeg** (kepala).
4. Simpan. Nomor kartu terbit otomatis (NPKT untuk Krama Tamiu, NPT untuk Tamiu).

### 8.2 Masa berlaku dan halaman Perhatian

Pemasih punya masa berlaku. Pantau dari **Dashboard → Perhatian**, atau halaman **Perhatian** pemasih.

| Status | Arti | Tindakan |
|---|---|---|
| **Aktif** | Masa berlaku berjalan | Tidak ada |
| **Akan habis** | Kurang dari sekitar 30 hari | Siapkan perpanjangan |
| **Tidak aktif** | Masa berlaku sudah lewat | Perpanjang |

### 8.3 Memperpanjang

1. Buka detail pemasih → **Perpanjang Pemasih**.
2. Isi tanggal perpanjangan dan akun penerima biaya administrasi (jika ada).
3. Simpan. Status kembali aktif dan tercatat di riwayat perpanjangan.

### 8.4 Cetak

Dari detail pemasih: kartu pemasih, kartu Tamiu, dan **jadwal dudukan**.

---

## 9. Paturunan — iuran krama mipil

**Menu: Paturunan.** Tab: **Daftar**, **Riwayat**, **Impor/Ekspor**.

> **Rumus tagihan:** nominal iuran × persen paturunan jenis krama mipil.
> Jika tagihan tidak sesuai, periksa persen di *Master → Jenis Krama*.

### 9.1 Membuat iuran

1. Buka panel **Iuran paturunan** → **Tambah iuran**.
2. Isi nama iuran (misal "Paturunan 2026"), nominal wajib, dan tanggal target (boleh kosong).
3. Simpan. Pilih iuran aktif untuk menentukan kolom tagihan di tabel.

### 9.2 Mencatat pembayaran

1. Di tab **Daftar**, cari krama dengan nama atau nomor kartu.
2. Tekan **Bayar**.
3. Isi: iuran, nominal wajib, **punia** (sumbangan sukarela, boleh kosong), tanggal, **akun kas**, dan keterangan.
4. Simpan. Muncul pesan berhasil. Pembayaran **otomatis masuk Buku Kas**.

> Pilih **akun kas** dengan benar. Jika kosong, saldo kas tidak bertambah.

### 9.3 Riwayat dan koreksi

Tab **Riwayat** memuat semua transaksi. Gunakan **Edit** atau **Hapus** untuk koreksi. Penghapusan meminta konfirmasi dan **dicatat** (alasan, jumlah, siapa yang menghapus) di Laporan → *Jejak Hapus Pembayaran*, jadi tidak bisa dilakukan diam-diam.

### 9.4 Menagih lewat WhatsApp

Tombol WhatsApp pada baris krama membuka dialog pengingat. Isi pesan diambil dari **Pengaturan → Umum → Template pesan WhatsApp**. Pesan dikirim manual lewat WhatsApp Anda, bukan otomatis.

### 9.5 Kartu paturunan

Tombol **Kartu** pada baris krama menghasilkan kartu paturunan (PDF) untuk dicetak.

---

## 10. Dudukan — iuran pemasih

**Menu: Dudukan.** Iuran **bulanan** untuk Krama Tamiu dan Tamiu. Tarif diambil dari *Master → Jenis Krama*. Tab: **Daftar**, **Tunggakan**, **Riwayat**, **Impor/Ekspor**.

> **Kapan tagihan mulai:**
> - Dicatat **sebelum 1 Juni 2026**: tagihan mulai bulan kalender berikutnya.
> - Dicatat **mulai 1 Juni 2026**: tagihan mulai 7 hari setelah tanggal pencatatan.
>
> Bayar di muka boleh sampai akhir masa berlaku pemasih.

### 10.1 Tab Daftar

1. Pilih bulan dan tahun (otomatis bulan berjalan).
2. Saring dengan banjar, klasifikasi, jenis, atau tunggakan.
3. Tekan **Bayar** pada baris pemasih. Tombol lain: **Kartu Dudukan** dan **Lihat Pemasih**.

### 10.2 Tab Tunggakan

Daftar pemasih yang masih punya sisa tagihan bulan lalu. Tombol WhatsApp membuka dialog pengingat.

### 10.3 Keringanan

Di dialog pembayaran, Anda bisa mencatat **keringanan** (pengurangan tagihan) lengkap dengan nominal dan alasan.

- Tinjau sebelum memutuskan: Laporan → **Pertimbangan Keringanan**.
- Arsip keputusan: Laporan → **Audit Keringanan**.

---

## 11. Pengumpulan — kerja petugas lapangan

**Menu: Pengumpulan** dan **Rekap & Riwayat**. Hanya akun **petugas** yang melihat menu ini; setelah login mereka langsung masuk ke halaman ini. Admin perlu paham alurnya untuk membimbing petugas.

### 11.1 Yang dilakukan petugas

1. Pilih jenis pembayaran: **Paturunan**, **Dudukan**, atau dana lain (punia, dana kerjasama).
2. Cari krama lewat nama atau nomor kartu, atau **scan QR** pada kartu.
3. Isi jumlah, tekan **Bayar**.
4. Jika perlu, **Cetak struk**. Di Chrome Android atau aplikasi APK petugas, struk dicetak ke printer thermal lewat Bluetooth.

Petugas **hanya melihat krama di banjar yang ditugaskan**.

### 11.2 Setoran uang

Uang yang dikumpulkan petugas **belum masuk kas** sampai disetor ke bendahara.

1. Petugas menyerahkan uang ke bendahara.
2. Bendahara (admin atau keuangan) membuka **Keuangan → Setoran**, mencentang pembayaran milik petugas tersebut (ada **Pilih semua**), mengisi **Tanggal setor**, lalu menekan **Terima setoran**.
3. Setelah diterima, pembayaran masuk buku kas pada tanggal setor dan **terkunci**. Bukti setoran dapat diunduh sebagai PDF.
4. Untuk mengubah atau menghapus pembayaran yang sudah disetor, **batalkan setoran** lebih dulu di riwayat setoran pada panel yang sama.
5. Di panel ini juga ada tombol **Catat Punia Kasukretan** dan **Catat Dana Kerjasama** untuk penerimaan di luar iuran.

Setoran yang terlambat ditandai peringatan. Pengingat ke petugas dapat dikirim jika layanan WhatsApp sudah disiapkan.

### 11.3 Aturan keamanan

- Petugas hanya boleh menambah atau menghapus pembayaran **miliknya sendiri yang belum disetor**.
- Setelah disetor, pembayaran tidak bisa dihapus dari HP petugas. Koreksi dilakukan admin atau bendahara.

### 11.4 Jika sinyal hilang

Pembayaran tersimpan di HP dan terkirim otomatis begitu online. Jika ada yang gagal terkirim, halaman menampilkan keterangannya.

### 11.5 Menghubungkan akun petugas

Petugas perlu dihubungkan ke nama di *Master → Tim Kasukretan* lewat **Pengaturan → Pengguna**. Tanpa itu, halaman Pengumpulan meminta admin memilihkan nama petugas.

Kartu identitas petugas bisa dicetak dari Master → Tim Kasukretan. Warga dapat mengecek keabsahan petugas lewat halaman publik `/cek-petugas`.

---

## 12. Keuangan

**Menu: Keuangan.** Tab: **Semua Transaksi**, **Setoran**, **Transfer**, **Pemasukan**, **Pengeluaran**.

| Tab | Fungsi |
|---|---|
| **Semua Transaksi** | Saldo tiap akun dan seluruh mutasi (buku kas). Pembayaran paturunan dan dudukan masuk otomatis. Pilih **akun** dan **periode** di sini; pilihan itu berlaku juga untuk tab lain. |
| **Setoran** | Terima setoran dari petugas, lihat yang belum disetor, riwayat, dan bukti PDF |
| **Transfer** | Pindah saldo antar akun, misalnya dari tunai ke bank |
| **Pemasukan** | Catat pemasukan selain iuran (donasi, bantuan, dll.) |
| **Pengeluaran** | Catat pengeluaran dengan pos biaya dan akun sumber |

### Mencatat pemasukan, pengeluaran, atau transfer

1. Buka tab yang sesuai, tekan tombol tambah. Form terbuka sebagai **jendela dialog**.
2. Isi tanggal, akun, pos, nominal, dan keterangan.
3. Simpan. Muncul pesan **berhasil disimpan**, dan saldo langsung berubah.

Koreksi dilakukan lewat **Edit** atau **Hapus** di riwayat tab terkait. Hanya admin dan bendahara yang boleh menghapus transaksi keuangan.

### Plafon dana dudukan

Alokasi dana dudukan per pos (Tim Banjar, Tim Bantuan) dipantau di Laporan → **Plafon Dana Dudukan**.

---

## 13. Lembaga dan badan usaha

**Menu: Lembaga.** Pendataan lembaga dan badan usaha di wewidangan desa adat.

- **Tambah** untuk mencatat lembaga/badan usaha baru, **Edit** untuk memperbarui.
- Kolom **IPMA** menandai yang memiliki surat Mautsaha Adat.
- Surat **ILIKITA Pemasih Mautsaha Adat** (usaha swasta komersial) diterbitkan lalu diarsipkan; cetak ulang dari Laporan → **Surat IPMA**.

---

## 14. Laporan dan surat

**Menu: Laporan.** Halaman ini menampilkan kartu-kartu laporan. Klik satu kartu, atur filter (periode, banjar, dll.), buka **pratinjau**, lalu **cetak** atau **simpan PDF**.

| Kelompok | Laporan |
|---|---|
| **Ringkasan** | Ringkasan Eksekutif |
| **Krama** | Rekap Krama, Laporan Krama Mipil, Laporan Pemasih, Laporan Paturunan, Laporan Punia, Punia Kasukretan & Dana Kerjasama, Capaian Paturunan per Tempek, Laporan Dudukan |
| **Keuangan** | Laporan Buku Kas, Rekap Penerimaan Paturunan, Posisi Uang Paturunan, Rekap Penerimaan Dudukan, Posisi Uang Dudukan, Posisi Uang Punia & Dana Kerjasama, Plafon Dana Dudukan, Jejak Hapus Pembayaran |
| **Penagihan** | Tunggakan Paturunan, Tunggakan Dudukan, Surat Penagihan Dudukan |
| **Surat** | Surat Keterangan Krama, Surat Keterangan Pindah, Surat IPMA (Mautsaha Adat) |
| **Keringanan** | Pertimbangan Keringanan, Audit Keringanan |

**Posisi Uang** menjawab pertanyaan "uangnya di mana?": total dibayar krama = yang masih **di tangan petugas** + yang sudah **di bendahara**.

### Membuat surat

- **Surat Keterangan / Surat Pindah:** buka detail krama mipil → pilih surat → pilih anggota, tujuan, tanggal → **Terbitkan**. Nomor surat otomatis dan suratnya diarsipkan; cetak ulang dari Laporan.
- **Surat Penagihan Dudukan:** untuk pemasih yang menunggak **3 bulan atau lebih**. Laporan → Surat Penagihan Dudukan → atur filter → pilih pemasih → buat surat. Nomor SP otomatis.

Pastikan **Profil Desa** (nama Bandesa, Panyarikan, tanda tangan) sudah terisi agar surat tampil lengkap.

---

## 15. Impor dan ekspor Excel

Tab **Impor/Ekspor** ada di Pipil, Pemasih, Paturunan, Dudukan, dan Master. Cocok untuk memasukkan data awal yang banyak.

1. Tekan **Unduh template**. Isi berkas Excel mengikuti kolom yang tersedia; jangan mengubah judul kolom.
2. Tekan **Impor Excel**, pilih berkas.
3. Aplikasi menampilkan **pratinjau**: ringkasan, peringatan, dan daftar baris yang salah. Perbaiki di Excel lalu ulangi bila ada kesalahan.
4. Jika pratinjau sudah benar, konfirmasi untuk menyimpan.
5. **Ekspor data** menyimpan data yang ada ke Excel (berguna sebagai arsip tambahan).

Urutan impor yang disarankan: **Master** (wilayah, jenis, akun) → **krama** → **anggota** → baru iuran dan pembayaran.

---

## 16. Pengaturan, pengguna, dan portal krama

**Menu: Pengaturan.** Tab yang tampil tergantung peran.

| Tab | Isi | Siapa |
|---|---|---|
| **Umum** | Kode wilayah; template pesan WhatsApp | Admin (kode wilayah); admin & keuangan (template) |
| **Akun** | Ganti password sendiri | Semua |
| **Database** | Backup dan restore | Admin |
| **Pengguna** | Kelola akun staf | Admin |
| **Portal Krama** | PIN akses krama | Admin |

### Menambah akun staf

**Pengaturan → Pengguna**:

1. Tambah pengguna, isi username, nama, dan **peran**.
2. Untuk peran petugas, pilih **nama petugas** dari Tim Kasukretan.
3. Berikan username dan password awal kepada orangnya. Pada login pertama mereka diminta mengganti password.
4. Akun orang yang sudah tidak bertugas: **nonaktifkan**, jangan dibiarkan aktif.

### Portal krama

Portal adalah halaman **baca saja** untuk warga. Mereka bisa melihat kartu digital keluarga dan tunggakan, tetapi tidak bisa membayar atau mengubah data.

**Admin menyiapkan:** Pengaturan → **Portal Krama** → atur PIN per krama atau sekaligus untuk banyak krama. Berikan **nomor kartu** dan **PIN** kepada krama.

**Warga memakai:**

1. Buka `alamat-aplikasi/portal/login`.
2. Masukkan nomor kartu dan PIN (atau scan QR kartu).
3. Lihat kartu digital, tunggakan paturunan (mipil), atau tunggakan dudukan (pemasih).

Ada juga halaman publik `/cek-tunggakan-paturunan` untuk mengecek tunggakan paturunan.

---

## 17. Backup dan restore

### Backup (rutin)

1. **Pengaturan → Database → Unduh backup**.
2. Berkas `.db` tersimpan di perangkat Anda. **Salin ke tempat lain** (flashdisk, Google Drive pengurus) dan beri tanggal pada nama berkas.

Lakukan **seminggu sekali**, serta **sebelum** impor besar atau perubahan besar. Aplikasi juga menampilkan pengingat backup bulanan.

### Restore (hanya darurat)

> **Restore menimpa SELURUH data** (krama, keuangan, akun). Jangan dipakai untuk membetulkan satu data. Untuk salah input, cukup edit atau hapus datanya.

1. **Pengaturan → Database → Restore**, pilih berkas `.db`.
2. Aplikasi menampilkan ringkasan isi berkas (nama desa, jumlah krama, akun admin). Periksa bahwa ini berkas yang benar.
3. Isi password admin dan ketik `RESTORE`.
4. Aplikasi **mengunduh otomatis backup kondisi saat ini** (`…-sebelum-restore.db`) sebelum menimpa. Simpan berkas itu.
5. **Jangan tutup halaman** sampai selesai.
6. Setelah selesai, login ulang memakai akun dari berkas backup.

Jika restore terhenti, kunci sistem kedaluwarsa sendiri setelah 30 menit, lalu bisa diulang.

---

## 18. Memasang di HP

Aplikasi bisa dipasang seperti aplikasi biasa dan dibuka layar penuh.

- **Android (Chrome):** buka alamat aplikasi → **Pasang aplikasi**, atau menu ⋮ → **Instal aplikasi**.
- **iPhone (Safari):** buka alamat aplikasi → **Bagikan** → **Tambah ke Layar Utama**.

Jika muncul **Versi baru aplikasi tersedia**, muat ulang halaman untuk memakai versi terbaru.

Petugas lapangan dapat memakai APK *Kasukretan Petugas* (untuk cetak struk Bluetooth): [PETUGAS-APK.md](./PETUGAS-APK.md) dan [PANDUAN-PASANG-APK-PETUGAS.md](./PANDUAN-PASANG-APK-PETUGAS.md).

---

## 19. Rutinitas admin

### Setiap hari
- [ ] Buka **Dashboard**, baca bagian **Perhatian**.
- [ ] Catat krama baru atau perubahan data (pindah, meninggal, kelahiran).
- [ ] Catat pembayaran yang diterima di kantor.

### Setiap minggu / setiap petugas selesai turun
- [ ] Terima **setoran** petugas di **Keuangan → Setoran**.
- [ ] Cocokkan uang fisik dengan total di aplikasi.
- [ ] **Unduh backup** dan salin ke tempat aman.

### Setiap bulan (tutup bulan)
- [ ] Pastikan semua setoran bulan ini sudah diterima.
- [ ] Periksa **Keuangan → Semua Transaksi** untuk bulan tersebut, cek saldo tiap akun dengan kas/bank sebenarnya.
- [ ] Cetak **Laporan Buku Kas**, **Rekap Penerimaan Paturunan/Dudukan**, dan **Tunggakan**.
- [ ] Kirim pengingat tunggakan; terbitkan **Surat Penagihan Dudukan** bagi yang ≥ 3 bulan.
- [ ] Perpanjang pemasih yang akan habis masa berlakunya.
- [ ] Presentasikan **Ringkasan Eksekutif** dalam paruman.

### Setiap tahun / awal periode
- [ ] Buat iuran paturunan baru.
- [ ] Tinjau persen paturunan dan nominal dudukan di **Master → Jenis Krama**.
- [ ] Tinjau akun pengguna: nonaktifkan yang tidak bertugas lagi.
- [ ] Perbarui nama Bandesa/Panyarikan di **Profil Desa** bila ada pergantian.

---

## 20. Jika ada masalah

| Masalah | Penyebab dan solusi |
|---|---|
| **Login gagal** | Periksa username dan password. Admin bisa memeriksa/mereset akun di Pengaturan → Pengguna. |
| **Lupa password admin** | Hubungi pengelola teknis aplikasi desa Anda. |
| **Diminta ganti password terus** | Simpan password baru sampai layar berpindah ke Dashboard. |
| **Nomor kartu tidak terbit** | Cek Pengaturan → Umum berstatus **Siap terbit nomor kartu**; pastikan banjar, tempek, dan arahan sudah dibuat. |
| **Tombol tambah/ubah/bayar tidak ada** | Peran Anda tidak punya hak itu. Minta admin mengubah peran bila perlu. |
| **Filter tempek/arahan kosong** | Pilih banjar dulu, lalu tempek. |
| **Pembayaran tercatat tapi saldo tidak berubah** | Pastikan **akun kas** dipilih saat membayar. Cek Keuangan → Semua Transaksi. Pembayaran petugas baru masuk kas setelah **setoran diterima**. |
| **Tagihan paturunan tidak sesuai** | Periksa persen jenis krama di Master dan iuran yang dipilih. |
| **Dudukan kosong atau 0** | Cek aturan mulai tagihan ([bagian 10](#10-dudukan--iuran-pemasih)), nominal dudukan di Master → Jenis Krama, dan masa berlaku pemasih. |
| **Pembayaran petugas belum terkirim** | Periksa internet HP petugas; pembayaran terkirim otomatis saat online. |
| **Impor Excel ditolak** | Baca daftar kesalahan di pratinjau; perbaiki barisnya, jangan ubah judul kolom, lalu impor ulang. |
| **PDF tidak bisa disimpan** | Coba muat ulang halaman dan ulangi. Pastikan internet stabil. |
| **Data tampak hilang** | Data ada di cloud, bukan di perangkat. Muat ulang, cek filter **Aktif/Nonaktif** dan periode. Restore adalah jalan terakhir. |

---

## 21. Istilah penting

| Istilah | Arti |
|---|---|
| **Krama Mipil** | Warga desa adat yang memiliki pipil (anggota penuh) |
| **Krama Tamiu / Tamiu** | Warga pendatang; disebut juga **pemasih** |
| **Pipil** | Lembar data keluarga krama mipil |
| **Pengarep / Pengajeg** | Kepala krama mipil / kepala krama pemasih |
| **NPK / NPKT / NPT** | Nomor kartu Krama Mipil / Krama Tamiu / Tamiu |
| **NIKA** | Nomor induk anggota |
| **Banjar / Tempek / Arahan** | Tingkatan wilayah desa adat, dari besar ke kecil |
| **Paturunan** | Iuran krama mipil |
| **Dudukan** | Iuran bulanan pemasih |
| **Punia** | Sumbangan sukarela |
| **Keringanan** | Pengurangan tagihan dudukan, dengan alasan dan keputusan |
| **Setoran** | Penyerahan uang hasil kutipan petugas kepada bendahara |
| **ILIKITA** | Instrumen legal internal kasukretan |
| **IPMA** | Izin/surat Mautsaha Adat (usaha komersial di wewidangan desa adat) |
| **Bandesa / Panyarikan** | Ketua desa adat / juru tulis |
| **Prajuru** | Pengurus desa adat |

Glosarium lengkap: [domain-glossary.md](./domain-glossary.md)

---

## Dokumen terkait

| Dokumen | Isi |
|---|---|
| [PANDUAN-PENGGUNA.md](./PANDUAN-PENGGUNA.md) | Referensi ringkas per modul |
| [PETUGAS-APK.md](./PETUGAS-APK.md) | APK petugas lapangan |
| [PANDUAN-PROYEK-DESA-BARU.md](./PANDUAN-PROYEK-DESA-BARU.md) | Pemasangan untuk desa adat baru (teknis) |
| [BACKUP.md](./BACKUP.md) | Backup terjadwal otomatis (teknis) |

---

*Kasukretan Krama — Tutorial Admin. Sesuaikan langkah dengan awig-awig dan kebijakan desa adat Anda.*
