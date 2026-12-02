# Tutorial Pengguna — Kasukretan Krama (PWA)

Panduan langkah demi langkah untuk mengoperasikan aplikasi, dari setup pertama sampai kegiatan harian.

> Referensi cepat per modul: [PANDUAN-PENGGUNA.md](./PANDUAN-PENGGUNA.md)

---

## Daftar isi

1. [Membuka dan login](#1-membuka-dan-login)
2. [Peta aplikasi](#2-peta-aplikasi)
3. [Checklist setup pertama kali](#3-checklist-setup-pertama-kali)
4. [Dashboard — titik awal harian](#4-dashboard--titik-awal-harian)
5. [Krama Mipil](#5-krama-mipil)
6. [Krama Tamiu & Tamiu (pemasih)](#6-krama-tamiu--tamiu-pemasih)
7. [Paturunan (iuran mipil)](#7-paturunan-iuran-mipil)
8. [Dudukan (iuran pemasih)](#8-dudukan-iuran-pemasih)
9. [Keuangan](#9-keuangan)
10. [Laporan dan surat](#10-laporan-dan-surat)
11. [Pengumpulan — untuk petugas lapangan](#11-pengumpulan--untuk-petugas-lapangan)
12. [Portal krama](#12-portal-krama)
13. [Pengaturan dan database](#13-pengaturan-dan-database)
14. [Pemasangan di HP](#14-pemasangan-di-hp)
15. [Jika ada masalah (FAQ)](#15-jika-ada-masalah-faq)
16. [Glosarium](#16-glosarium)

---

## 1. Membuka dan login

1. Buka alamat aplikasi di browser, misalnya `https://<nama-proyek>.vercel.app`.
2. Masukkan **username** dan **password**, lalu tekan **Masuk**.
3. Jika akun baru atau password masih bawaan, layar **Ganti password** muncul lebih dulu. Isi password baru, lalu simpan.
4. Setelah berhasil, Anda masuk ke **Dashboard** (atau ke halaman **Pengumpulan** untuk akun petugas).

> Aplikasi memerlukan koneksi internet. Tanpa koneksi, data tidak bisa dibuka atau disimpan. Pengecualian: pembayaran yang dicatat petugas akan disimpan sementara dan dikirim saat koneksi kembali.

---

## 2. Peta aplikasi

Menu utama ada di bagian atas atau samping layar, tergantung perangkat. Menu yang tampil mengikuti peran akun Anda.

```
Dashboard            ← ringkasan dan menu cepat
Krama Mipil          ← keluarga mipil
Krama Tamiu & Tamiu  ← pemasih (Perhatian: masa berlaku)
Paturunan            ← iuran dan bayar mipil
Dudukan              ← iuran bulanan pemasih
Keuangan             ← buku kas, setoran, pemasukan, pengeluaran
Lembaga/Badan        ← lembaga dan surat IPMA
Laporan              ← semua laporan dan surat
Master Data          ← wilayah, jenis, profil desa, tim, keuangan
Pengaturan           ← umum, akun, database, pengguna, portal
```

### Alur data

```
Pengaturan → Umum            (kode wilayah desa)
      ↓
Master Data                  (banjar, jenis krama, akun kas, tim)
      ↓
Krama Mipil / Pemasih        (input keluarga)
      ↓
Paturunan / Dudukan          (buat iuran, catat bayar)
      ↓
Keuangan → Buku Kas          (otomatis dari pembayaran + input manual)
      ↓
Laporan                      (cetak PDF dan surat)
```

> **Jangan loncat urutan.** Tanpa kode wilayah, nomor kartu tidak terbit. Tanpa akun kas, pembayaran tidak punya tujuan.

---

## 3. Checklist setup pertama kali

Kerjakan berurutan. Lanjut ke langkah berikutnya setelah langkah sebelumnya selesai.

### ☐ Langkah 1 — Kode wilayah desa

**Menu:** Pengaturan → tab **Umum**

| Field | Format |
|-------|--------|
| Kode kabupaten | 2 digit |
| Kode kecamatan | 2 digit |
| Kode desa adat | 4 digit |
| Nama kabupaten, kecamatan, desa adat | teks bebas |

Simpan, lalu pastikan status **Siap terbit nomor kartu** dan pratinjau nomor kartu sudah sesuai.

> Kode wilayah **tidak bisa diubah** setelah ada krama terdaftar.

### ☐ Langkah 2 — Profil desa

**Menu:** Master Data → tab **Profil Desa**

- Logo desa dan logo MDA (untuk cetak)
- Nama Bandesa, Panyarikan, dan tanda tangan (untuk surat PDF)
- Alamat dan kontak desa
- Ketentuan desa (nyada dan luput, batas umur)

### ☐ Langkah 3 — Wilayah

**Menu:** Master Data → tab **Wilayah**

Tambahkan banjar (kode 2 digit), lalu tempek di dalam banjar, lalu arahan di dalam tempek.

```
Banjar Sukawati (01)
  └── Tempek Puseh
        ├── Arahan Utara
        └── Arahan Selatan
```

### ☐ Langkah 4 — Jenis krama dan tarif

**Menu:** Master Data → tab **Jenis Krama**

- **Jenis Krama Mipil:** nama dan persen paturunan. Persen ini menentukan tagihan paturunan.
- **Jenis Krama Tamiu** dan **Jenis Tamiu:** nama dan nominal dudukan per bulan.

### ☐ Langkah 5 — Akun keuangan

**Menu:** Master Data → tab **Keuangan**

Minimal buat:
- satu akun **Dana Paturunan** (misalnya Kas Paturunan),
- satu akun **Dana Dudukan** (misalnya Kas Dudukan).

### ☐ Langkah 6 — Tim kasukretan (jika memakai petugas lapangan)

**Menu:** Master Data → tab **Tim Kasukretan**

Tambahkan nama petugas dan banjar penugasannya. Setiap akun petugas harus dihubungkan ke nama di tab ini.

### ☐ Langkah 7 — Input krama

**Menu:** Krama Mipil → **Tambah** (atau impor Excel di tab **Impor**)

### ☐ Langkah 8 — Iuran paturunan

**Menu:** Paturunan → panel **Iuran paturunan** → **Tambah iuran**

### ☐ Langkah 9 — Backup pertama

**Menu:** Pengaturan → tab **Database** → **Unduh backup**

---

## 4. Dashboard — titik awal harian

**Menu:** Dashboard (halaman pertama setelah login)

Dashboard menampilkan:
- jumlah krama aktif per jenis (klik untuk membuka daftar),
- komposisi krama per banjar,
- menu cepat ke modul utama.

**Kebiasaan baik:** mulai hari kerja dari Dashboard, lalu buka **Krama Tamiu & Tamiu → Perhatian** untuk memeriksa pemasih yang akan habis atau tidak aktif.

---

## 5. Krama Mipil

**Menu:** Krama Mipil

### 5.1 Daftar krama

- Filter **Aktif** dan **Nonaktif**.
- Cari berdasarkan nama atau nomor kartu. Filter banjar, lalu tempek, lalu arahan, dan jenis mipil.
- Klik baris untuk membuka detail.

### 5.2 Tambah krama baru

1. Klik **Tambah Krama Mipil**.
2. Isi data kepala krama, jenis krama mipil, wilayah (banjar, tempek, arahan), alamat, dan nomor WhatsApp.
3. Tambah anggota keluarga. Pilih **Pengarep** (kepala krama).
4. Simpan. Nomor kartu terbit otomatis.

> **Foto KK dan KTP:** Anda bisa memfoto Kartu Keluarga atau KTP untuk mengisi data anggota secara otomatis. Periksa hasilnya sebelum disimpan. Field adat tetap diisi manual.

> Jika nomor kartu tidak muncul, periksa kembali kode wilayah di langkah 1.

### 5.3 Detail dan cetak

Dari detail krama, Anda bisa:
- membuka **Edit**,
- membuat **Surat keterangan** atau **Surat pindah** (lihat [bagian 10](#10-laporan-dan-surat)),
- mencetak **pipil** dan **kartu krama**.

### 5.4 Nonaktifkan dan aktifkan kembali

- **Nonaktifkan** krama yang meninggal atau pindah keluar desa. Krama nonaktif tidak tampil di tab **Aktif**.
- **Aktifkan kembali:** buka tab **Nonaktif**, lalu pilih aksi reaktivasi pada baris krama.

---

## 6. Krama Tamiu & Tamiu (pemasih)

**Menu:** Krama Tamiu & Tamiu

### 6.1 Tambah pemasih

1. Klik **Tambah**, lalu pilih **Krama Tamiu** atau **Tamiu**.
2. Isi jenis, tanggal pencatatan, wilayah, dan kontak.
3. Tambah anggota dan pilih **Pengajeg** (kepala krama).
4. Simpan. Nomor kartu terbit otomatis (NPKT untuk Krama Tamiu, NPT untuk Tamiu).

### 6.2 Masa berlaku dan perhatian

| Status | Arti | Tindakan |
|--------|------|----------|
| **Aktif** | Masa berlaku masih berjalan | Tidak ada |
| **Akan habis** | Tinggal sebentar lagi (≤ 30 hari) | Siapkan perpanjangan |
| **Tidak aktif** | Masa berlaku lewat | Perpanjang pemasih |

**Menu:** Krama Tamiu & Tamiu → **Perhatian**. Filter tersedia untuk **Akan habis** dan **Tidak aktif**.

### 6.3 Perpanjang pemasih

1. Buka detail pemasih, lalu pilih **Perpanjang**.
2. Isi tanggal perpanjangan dan akun penerima biaya administrasi (jika ada).
3. Simpan. Status kembali aktif.

---

## 7. Paturunan (iuran mipil)

**Menu:** Paturunan

Tagihan = nominal iuran × persen jenis krama mipil.

### 7.1 Mengelola iuran

1. Di panel **Iuran paturunan**, klik **Tambah iuran**.
2. Isi nama, nominal wajib, dan tanggal target (opsional).
3. Pilih iuran aktif untuk menentukan kolom tagihan di tabel.

### 7.2 Mencatat pembayaran

1. Cari krama (nama atau nomor kartu).
2. Klik **Bayar**.
3. Isi iuran, nominal wajib, punia (opsional), tanggal, akun kas, dan keterangan.
4. Simpan. Pembayaran otomatis masuk ke **Keuangan → Buku Kas**.

### 7.3 Riwayat dan koreksi

Tab **Riwayat** menampilkan semua transaksi. Gunakan **Edit** atau **Hapus** untuk koreksi. Setiap penghapusan meminta konfirmasi.

### 7.4 Penagihan

Dari daftar krama, tombol WhatsApp membuka dialog pengingat. Pesan disalin dari template di **Pengaturan → Template pesan WhatsApp**, lalu dikirim lewat WhatsApp Web atau aplikasi WhatsApp.

---

## 8. Dudukan (iuran pemasih)

**Menu:** Dudukan

Iuran bulanan Krama Tamiu dan Tamiu. Tarif diambil dari **Master Data → Jenis Krama**.

> **Aturan mulai tagihan:**
> - Pencatatan **sebelum 1 Juni 2026**: tagihan mulai bulan kalender berikutnya.
> - Pencatatan **mulai 1 Juni 2026**: tagihan mulai 7 hari setelah tanggal pencatatan.
>
> Pembayaran di muka boleh dilakukan sampai akhir masa berlaku pemasih.

### 8.1 Tab Daftar

1. Pilih bulan dan tahun (default: bulan berjalan).
2. Filter banjar, klasifikasi, jenis, atau tunggakan.
3. Klik **Bayar** pada baris pemasih.

### 8.2 Tab Tunggakan

Pemasih dengan sisa tagihan dari bulan sebelumnya. Tombol WhatsApp membuka dialog pengingat (sama seperti paturunan, pesan dikirim manual).

### 8.3 Keringanan

Dari dialog pembayaran, Anda bisa mencatat **keringanan** (pengurangan tagihan) beserta nominal dan alasannya.

- Peninjauan sebelum keputusan: **Laporan → Pertimbangan Keringanan**.
- Arsip keputusan: **Laporan → Audit Keringanan**.

---

## 9. Keuangan

**Menu:** Keuangan

| Bagian | Fungsi |
|--------|--------|
| **Buku Kas** | Saldo per akun dan mutasinya. Pembayaran paturunan dan dudukan tercatat otomatis. |
| **Transfer** | Pindahkan saldo antar akun kas, misalnya tunai ke bank. |
| **Pemasukan** | Catat pemasukan selain iuran (donasi, bantuan). |
| **Pengeluaran** | Catat pengeluaran dengan pos biaya dan akun sumber. |
| **Plafon dana dudukan** | Atur alokasi dana dudukan per periode. |
| **Setoran** | Pantau uang hasil pengumpulan petugas yang belum disetor ke bendahara. |

> Jika setoran petugas sudah lewat batas, aplikasi menampilkan peringatan. Dari sini Anda bisa mengirim pengingat ke petugas (jika layanan WhatsApp sudah dikonfigurasi).

---

## 10. Laporan dan surat

**Menu:** Laporan

Halaman ini berisi semua laporan dan surat, dikelompokkan menurut kegunaannya. Klik kartu laporan, atur filter, lalu buka **Pratinjau**. Dari pratinjau, Anda bisa mencetak atau menyimpan PDF.

| Kelompok | Contoh |
|----------|--------|
| Ringkasan | Ringkasan Eksekutif |
| Krama | Rekap Krama, Laporan Mipil, Laporan Pemasih, Laporan Paturunan, Laporan Dudukan |
| Keuangan | Buku Kas, Rekap Penerimaan Paturunan, Rekap Penerimaan Dudukan, Posisi Uang, Plafon Dana Dudukan |
| Tunggakan dan penagihan | Tunggakan Paturunan, Tunggakan Dudukan, Surat Penagihan Dudukan |
| Surat | Surat Keterangan Krama, Surat Keterangan Pindah, Surat Mautsaha Adat (IPMA) |
| Keringanan | Pertimbangan Keringanan, Keringanan Dudukan, Audit Keringanan |

### Membuat surat keterangan atau pindah

1. Buka detail krama mipil.
2. Pilih **Surat Keterangan** atau **Surat Pindah**.
3. Pilih anggota, tujuan, dan tanggal, lalu **Terbitkan**.

Surat yang sudah terbit diarsipkan. Untuk mencetak ulang, buka kembali dari **Laporan**.

### Surat penagihan dudukan

Untuk pemasih dengan tunggakan minimal 3 bulan: **Laporan → Surat Penagihan Dudukan** → filter → pilih pemasih → **Buat surat**.

---

## 11. Pengumpulan — untuk petugas lapangan

Halaman ini dipakai petugas lapangan. Login dengan akun ber-peran **petugas**. Setelah login, Anda langsung masuk ke **Pengumpulan**.

1. Pilih jenis pembayaran: **Paturunan**, **Dudukan**, atau dana lain.
2. Cari krama dengan nama atau nomor kartu, atau tekan **Scan QR kartu**.
3. Isi jumlah dan simpan pembayaran.
4. Opsional: cetak struk. Di Chrome Android atau APK *Kasukretan Petugas*, struk dicetak ke printer thermal lewat Bluetooth.

### Uang yang harus disetor

Setiap pembayaran yang dicatat masuk ke daftar **belum disetor**. Tampilkan total ini ke bendahara, lalu serahkan uangnya. Setelah bendahara menerima setoran, pembayaran berpindah ke status sudah disetor.

### Jika koneksi terputus

Pembayaran tetap tersimpan di HP dan dikirim otomatis saat koneksi kembali. Jika ada pengiriman yang gagal, halaman akan menampilkan keterangannya.

### Wilayah petugas

Petugas hanya melihat krama di banjar yang ditugaskan kepadanya. Tim Bantuan tidak memiliki pembayaran paturunan.

---

## 12. Portal krama

Krama bisa melihat data sendiri di portal. Portal hanya baca. Pembayaran tetap dicatat oleh kantor atau petugas.

### Untuk admin: mengaktifkan PIN

1. Buka **Pengaturan → Portal Krama**.
2. Atur PIN untuk krama, satu per satu atau sekaligus.
3. Berikan nomor kartu dan PIN kepada krama.

### Untuk krama

1. Buka `https://<nama-proyek>.vercel.app/portal/login`.
2. Masukkan **nomor kartu** dan **PIN**. Anda juga bisa memindai QR kartu.
3. Di portal, Anda dapat melihat:
   - kartu digital anggota keluarga yang aktif,
   - tunggakan paturunan (krama mipil),
   - tunggakan dudukan (krama pemasih).

---

## 13. Pengaturan dan database

**Menu:** Pengaturan. Tab yang tampil tergantung peran.

| Tab | Isi | Siapa |
|-----|-----|-------|
| **Umum** | Kode wilayah (ubah: admin). Template pesan WhatsApp (ubah: admin dan keuangan) | Sesuai hak masing-masing |
| **Akun** | Ganti password sendiri | Semua staf |
| **Database** | Backup dan restore | Admin |
| **Pengguna** | Tambah, ubah, dan nonaktifkan akun staf | Admin |
| **Portal Krama** | PIN krama | Admin |

### Backup

1. Buka **Pengaturan → Database**.
2. Klik **Unduh backup**. Berkas `.db` tersimpan di perangkat Anda.

Lakukan backup minimal sekali seminggu, dan sebelum operasi besar. Aplikasi juga mengingatkan backup setiap bulan.

### Restore

> **Restore menimpa seluruh data cloud** (krama, keuangan, dan akun). Lakukan hanya jika benar-benar diperlukan.

1. Buka **Pengaturan → Database → Restore**.
2. Pilih berkas `.db`. Aplikasi menampilkan ringkasan isinya (nama desa, jumlah krama, akun admin).
3. Isi password admin, lalu ketik `RESTORE`.
4. Aplikasi otomatis mengunduh backup data saat ini (`…-sebelum-restore.db`) sebelum restore dimulai.
5. Jangan tutup halaman selama proses berjalan.
6. Setelah selesai, login ulang dengan akun dari berkas backup.

Jika restore terhenti, kunci akan otomatis kedaluwarsa setelah 30 menit. Anda juga bisa mengulang restore.

---

## 14. Pemasangan di HP

Aplikasi bisa dipasang di layar utama HP, lalu dibuka layar penuh.

- **Android (Chrome):** buka alamat aplikasi → tombol **Pasang aplikasi**, atau menu ⋮ → **Instal aplikasi**.
- **iPhone (Safari):** buka alamat aplikasi → tombol **Bagikan** → **Tambah ke Layar Utama**.

Jika ada versi baru aplikasi, pemberitahuan **Versi baru aplikasi tersedia** muncul. Muat ulang untuk memakai versi terbaru.

Petugas lapangan juga bisa memakai APK *Kasukretan Petugas* (lihat [PETUGAS-APK.md](./PETUGAS-APK.md)).

---

## 15. Jika ada masalah (FAQ)

**Login gagal.** Periksa username dan password. Admin dapat memeriksa akun di **Pengaturan → Pengguna**.

**Diminta ganti password terus.** Simpan password baru dulu sampai layar berpindah ke Dashboard.

**Nomor kartu tidak muncul.** Pastikan **Pengaturan → Umum** sudah berstatus **Siap terbit nomor kartu**, dan banjar, tempek, serta arahan sudah dibuat.

**Tombol tambah, ubah, atau bayar tidak ada.** Peran Anda tidak punya hak tersebut. Minta admin mengubah peran jika diperlukan.

**Filter tempek atau arahan kosong.** Pilih banjar dulu. Tempek muncul setelah banjar dipilih. Arahan muncul setelah tempek dipilih.

**Pembayaran sudah dicatat tapi saldo tidak berubah.** Pastikan akun kas sudah dipilih saat membayar. Lalu buka **Keuangan → Buku Kas** dan refresh.

**Tagihan paturunan tidak sesuai.** Tagihan = nominal iuran × persen jenis krama mipil. Periksa **Master Data → Jenis Krama** dan iuran yang dipilih.

**Dudukan tidak muncul atau bernilai 0.** Periksa aturan mulai tagihan di [bagian 8](#8-dudukan-iuran-pemasih), nominal dudukan di **Jenis Krama**, dan masa berlaku pemasih.

**Pembayaran petugas belum terkirim.** Periksa koneksi internet. Pembayaran tersimpan di HP dan dikirim saat online.

**Data hilang setelah update aplikasi.** Data tersimpan di cloud, bukan di perangkat. Jika data benar-benar hilang, hubungi admin untuk restore dari backup.

**Perubahan anggota keluarga belum tersimpan.** Perubahan anggota baru tersimpan setelah Anda menekan **Simpan**.

---

## 16. Glosarium

| Istilah | Arti |
|---------|------|
| **NPK** | Nomor kartu Krama Mipil |
| **NPKT / NPT** | Nomor kartu Krama Tamiu / Tamiu |
| **NIKA** | Nomor induk anggota mipil |
| **Pengarep** | Kepala krama mipil |
| **Pengajeg** | Kepala krama pemasih |
| **Pipil** | Lembar data keluarga mipil |
| **Pemasih** | Krama Tamiu atau Tamiu |
| **Paturunan** | Iuran krama mipil |
| **Dudukan** | Iuran bulanan pemasih |
| **ILIKITA** | Instrumen legal internal kasukretan |
| **IPMA** | Surat mautsaha adat (usaha komersial) |
| **Banjar / Tempek / Arahan** | Tingkatan wilayah desa adat |

Glosarium lengkap: [domain-glossary.md](./domain-glossary.md)

---

## Dokumen terkait

| Dokumen | Isi |
|---------|-----|
| [PANDUAN-PENGGUNA.md](./PANDUAN-PENGGUNA.md) | Referensi modul ringkas |
| [PETUGAS-APK.md](./PETUGAS-APK.md) | Pemasangan APK petugas lapangan |
| [PANDUAN-PROYEK-DESA-BARU.md](./PANDUAN-PROYEK-DESA-BARU.md) | Instalasi untuk desa adat baru |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Ringkasan teknis |

---

*Kasukretan Krama — Tutorial Pengguna. Sesuaikan langkah operasional dengan kebijakan dan adat desa adat Anda.*
