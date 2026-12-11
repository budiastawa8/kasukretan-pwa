# Naskah & Storyboard Video Promosi Kasukretan Krama

Durasi utuh ±3:30 (16:9). Potongan 9:16 per segmen untuk Reels/Shorts/TikTok.
Gunakan data dummy (desa demo lokal) — jangan tampilkan NIK/foto krama asli.

| # | Segmen | Durasi | Visual | Narasi (voiceover) |
|---|--------|--------|--------|--------------------|
| 1 | Masalah | 0:30 | Buku pipil menumpuk, coretan, kuitansi berserakan; petugas mencatat di kertas; bendesa mencari data | "Data krama tercecer di banyak buku. Iuran paturunan dan dudukan sulit dilacak. Laporan untuk paruman memakan waktu berhari-hari." |
| 2 | Solusi | 0:30 | Logo + dashboard; ikon fitur muncul bergantian: Krama, Iuran, Kas, ILIKITA, Kartu, Laporan PDF | "Kasukretan Krama: satu aplikasi untuk administrasi desa adat. Tanpa instal, jalan di HP maupun komputer." |
| 3 | Tutorial 1: Input Krama | 0:40 | Rekam layar: Krama Mipil → Tambah → isi data → (opsional) scan KK/KTP → Simpan → Cetak kartu | "Tambah krama baru dalam hitungan menit. Foto KK atau KTP bisa dipindai otomatis. Kartu krama langsung bisa dicetak." |
| 4 | Tutorial 2: Paturunan & Dudukan | 0:50 | Rekam layar: cari krama / scan QR → pilih tagihan → catat bayar → pipil/kuitansi → rekap kas | "Catat paturunan dan dudukan, cetak pipil, dan kas ikut terhitung otomatis." |
| 5 | Tutorial 3: Cara kerja QR | 0:50 | Kartu ber-QR → petugas scan (HP) → pembayaran tercatat (tunjukkan mode offline) → krama scan di portal (nomor kartu + PIN) → stiker rumah & QR ILIKITA | "Setiap kartu punya QR. Petugas cukup scan, pembayaran tercatat — bahkan tanpa sinyal. Krama bisa cek tagihannya sendiri di portal." |
| 6 | Penutup / CTA | 0:15 | Ringkasan manfaat + kontak/uji coba | "Transparan, cepat, aman, dengan backup terenkripsi. Hubungi kami untuk uji coba di desa Anda." |

## Persiapan rekaman
1. `npm run db:init` dengan `TURSO_DATABASE_URL=file:./data/demo.db` dan `JWT_SECRET` inline (jangan sentuh produksi).
2. Isi ±20 krama dummy, beberapa tagihan paturunan/dudukan.
3. Cetak 1 kartu krama dummy ber-QR untuk adegan scan.
4. Rekam layar (OBS) 1080p; HP untuk adegan scan petugas.

## Pasca produksi
Voiceover ID (ElevenLabs/rekaman sendiri), subtitle, musik latar lembut, zoom/sorot pada tombol penting, ekspor 16:9 + potongan 9:16.
