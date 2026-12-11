# Shot List & Naskah Voiceover — Video Promosi Kasukretan Krama

Pelengkap `VIDEO-PROMO-NASKAH.md`. Rekam di desa demo (`data/demo.db`, lihat `scripts/seed-demo.ts`).
Login admin `admin` / `demo1234` · petugas `petugas1` / `demo1234` · portal: nomor kartu + PIN `1234`.
Rekam 1080p, zoom browser 110–125%, kursor besar. Tarif bicara ±150 kata/menit.

Menu (sidebar): Dashboard · Krama › Pipil / Pemasih · Iuran › Pengumpulan, Rekap & Riwayat, Paturunan, Dudukan · Operasional › Keuangan, Laporan · Sistem › Master.

---

## 1. Masalah (0:30) — animasi/stok, bukan rekaman layar
| Detik | Visual | Voiceover |
|---|---|---|
| 0–8 | Tumpukan buku pipil, coretan tangan | "Data krama dicatat di banyak buku. Satu halaman hilang, satu keluarga hilang dari catatan." |
| 8–18 | Petugas mencatat iuran di kertas, kuitansi berserakan | "Iuran paturunan dan dudukan dicatat manual. Siapa sudah bayar, siapa belum — sulit dipastikan." |
| 18–30 | Bendesa membolak-balik buku, jam berputar | "Saat paruman tiba, menyusun laporan memakan waktu berhari-hari." |

## 2. Solusi (0:30)
| Detik | Visual | Voiceover |
|---|---|---|
| 0–6 | Logo + judul "Kasukretan Krama" | "Kasukretan Krama: administrasi desa adat dalam satu aplikasi." |
| 6–24 | Dashboard, lalu potongan cepat 3–4 dtk: Pipil, Paturunan/Dudukan, Keuangan, Laporan PDF, kartu krama | "Data krama, iuran, kas, surat, kartu, dan laporan — semua terhubung." |
| 24–30 | Layar HP + laptop berdampingan | "Tanpa instal. Cukup buka di HP atau komputer." |

## 3. Tutorial 1 — Input Krama (0:40)
Langkah rekam (login admin) — wizard 4 langkah, sudah ditelusuri:
1. Sidebar **Krama › Pipil** → daftar 20 krama. *(zoom ke tabel, 4 dtk)*
2. Klik **Pipil Baru** (kanan atas, sebelah "Stiker QR") → "Daftar Krama Mipil Baru".
3. **Langkah 1 Pengarep:** klik **Isi data Pengarep** (nama, tempat/tgl lahir, dll.) — atau **Scan KK** untuk mengisi semua anggota sekaligus. *(ketik di-speed 2×)*
4. **Langkah 2 Anggota keluarga:** tambah istri/anak.
5. **Langkah 3 Wilayah & kontak:** pilih banjar, alamat, no. kontak.
6. **Langkah 4 Tinjau & simpan:** simpan → nomor kartu terbit otomatis. *(sorot nomor 3 dtk)*
7. Buka krama tadi → cetak kartu → pratinjau kartu ber-QR.

Voiceover:
"Menambah krama baru cukup beberapa langkah. Pilih banjar, isi data kepala keluarga dan anggotanya. Punya foto KK atau KTP? Aplikasi bisa membacanya otomatis. Setelah disimpan, nomor kartu terbit sendiri, dan kartu krama lengkap dengan QR siap dicetak."

## 4. Tutorial 2 — Paturunan & Dudukan (0:50)
Catatan: menu **Pengumpulan** hanya untuk akun petugas; admin mencatat lewat halaman Paturunan/Dudukan.
Langkah rekam (login admin):
1. **Iuran › Paturunan** → cari krama yang belum lunas (krama ke-11 ke atas) → klik **Bayar**.
2. Dialog pembayaran → Rp150.000 → simpan → centang **Cetak struk setelah simpan** → simpan → halaman struk terbuka → tunjukkan tombol **Cetak**. (Printer dipilih sekali di **Pengaturan › Printer Struk**; tanpa centang, pembayaran tersimpan tanpa struk.)
3. **Iuran › Dudukan** → pilih krama → bulan April → Rp25.000 → simpan.
4. **Operasional › Keuangan** → saldo kas bertambah otomatis.
Alternatif (versi lapangan): login petugas → **Pengumpulan** → kartu **Paturunan** atau **Dudukan** → cari krama → catat.

Voiceover:
"Mencatat paturunan: cari nama krama, jumlahnya sudah terisi, simpan. Mau struknya? Centang cetak struk, dan langsung keluar dari printer. Dudukan sama mudahnya: pilih bulan, simpan. Lihat di Keuangan — kas sudah bertambah otomatis, tanpa catat dua kali."

## 5. Tutorial 3 — Cara kerja QR (0:50)
Perlu: 1 kartu krama dummy tercetak/di layar, HP untuk rekam adegan scan.
1. Tunjukkan kartu krama dummy dengan QR (close-up).
2. HP petugas (login `petugas1`): **Pengumpulan** → pilih **Paturunan** (mipil) atau **Dudukan** (pemasih) → tombol **Scan QR kartu mipil/pemasih**. Ada juga **Punia Kasukretan** dan **Dana Kerjasama**.
3. Arahkan kamera ke QR → data krama muncul seketika → catat pembayaran.
4. (Opsional, peragakan) matikan wifi/mode pesawat → catat pembayaran → tunjukkan antrean tertunda → nyalakan kembali → tersinkron. *(uji dulu; jika tak mulus, lewati)*
5. Portal krama: buka `/portal/login` → pindai QR yang sama atau ketik nomor kartu + PIN `1234` → tampil tagihan dan riwayat.
6. Montase cepat: stiker rumah ber-QR, surat ILIKITA dengan QR di footer, halaman publik cek petugas.

Voiceover:
"Setiap krama punya kartu dengan QR. Petugas cukup memindai, data krama langsung muncul, dan pembayaran dicatat. Bahkan tanpa sinyal, catatan tersimpan dan terkirim saat kembali online. Krama pun bisa memindai kartunya sendiri di portal untuk melihat tagihan. QR juga dipakai di stiker rumah dan surat resmi, agar keasliannya mudah dicek."

## 6. Penutup / CTA (0:15)
| Visual | Voiceover |
|---|---|
| Ringkasan 4 ikon: Transparan · Cepat · Aman · Backup terenkripsi | "Lebih transparan, lebih cepat, lebih aman — dengan backup terenkripsi." |
| Logo + kontak/uji coba | "Hubungi kami untuk uji coba di desa adat Anda." |

---

## Daftar periksa sebelum rekam
- [ ] Jalankan dengan DB demo (jangan produksi).
- [ ] Tutup notifikasi, bookmark, tab lain; mode layar penuh.
- [ ] Uji ulang alur scan QR dan mode offline sebelum merekam.
- [ ] Pastikan tidak ada data nyata di layar (NIK, foto).
- [ ] Rekam tiap segmen terpisah, 2–3 kali ambil; potong jeda saat edit.
- [ ] Ekspor 16:9 dan potongan 9:16 (Pengumpulan di HP untuk versi vertikal).

## Hasil penelusuran (sudah diverifikasi di aplikasi)
- Tombol tambah krama = **Pipil Baru**; wizard 4 langkah (sudah dikoreksi di atas).
- Akun petugas ada di tabel `user` (peran `petugas`); seed sudah diperbaiki.
- Seed kini menandai semua pembayaran lama sudah disetor, agar tak muncul banner "belum menyetor".
- Banner **Pengingat backup bulanan** di dashboard admin: klik "Nanti (3 hari)" sebelum merekam.
- Belum diuji: dialog Pengarep/Scan KK secara rinci, scan QR dengan kamera, mode offline.
