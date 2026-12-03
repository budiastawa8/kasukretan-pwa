# Panduan Pasang Aplikasi Kasukretan Petugas

Untuk petugas lapangan. Aplikasi ini dipakai mencatat pembayaran dan mencetak struk lewat printer Bluetooth. Hanya untuk HP **Android**.

## A. Memasang aplikasi (sekali saja)

1. **Unduh berkas** `kasukretan-petugas-….apk` dari grup WhatsApp atau tautan yang dikirim admin.
   - Kalau berkasnya berakhiran `.zip`, buka dulu dengan aplikasi **File / Files**, lalu pilih **Ekstrak**.
2. **Ketuk berkas APK** itu untuk memasang.
3. Kalau muncul pesan *"Demi keamanan, ponsel tidak diizinkan memasang aplikasi dari sumber ini"*:
   - Ketuk **Setelan**, lalu nyalakan **Izinkan dari sumber ini**, lalu kembali dan ketuk **Pasang**.
4. Kalau muncul peringatan **Play Protect** ("aplikasi tidak dikenal"):
   - Ketuk **Detail lainnya**, lalu **Tetap pasang**. Ini normal karena aplikasi tidak dari Play Store.
5. Ketuk **Buka** setelah selesai.

**Memperbarui:** pasang APK baru dengan cara yang sama. Tidak perlu menghapus yang lama, dan data tidak hilang.

**Pernah memasang versi percobaan sebelumnya?** Kalau muncul pesan *"Aplikasi tidak diinstal karena paket ini bentrok dengan paket yang sudah ada"*, hapus aplikasi lama dulu: tekan lama ikon **Kasukretan Petugas**, pilih **Copot pemasangan**, lalu pasang APK ini. Cukup sekali; pembaruan berikutnya langsung menimpa. Data tidak hilang karena ada di server. Hanya printer yang perlu dipilih ulang. **Pastikan catatan pembayaran yang belum terkirim sudah tersinkron sebelum menghapus.**

## B. Pertama kali dibuka

1. Isi **nama desa** dan **alamat aplikasi desa** (dari admin, bentuknya `https://nama-desa.vercel.app`), lalu ketuk **Simpan & masuk**. Cukup sekali; berikutnya aplikasi langsung membuka halaman masuk.
2. **Masuk** dengan akun petugas dari admin desa.
3. Izinkan **Kamera** (untuk scan kartu) dan **Bluetooth / Perangkat sekitar** (untuk printer) bila diminta. Pilih **Izinkan**.
4. Anda akan masuk ke halaman **Pengumpulan**.

Salah isi desa? Di layar masuk, ketuk **Ganti desa / server**.

## C. Menyambungkan printer (sekali saja per printer)

1. Nyalakan printer.
2. Di HP buka **Pengaturan, lalu Bluetooth**, pilih nama printer, dan **pasangkan** (PIN biasanya `0000` atau `1234`).
3. Buka aplikasi, masuk ke layar **struk**, ketuk **ikon Bluetooth**, pilih printer Anda.
4. Ketuk **Cetak**.

Setelah itu, cetak berikutnya tersambung otomatis. Cukup pastikan **printer menyala dan dekat HP**. Tidak perlu memilih printer lagi, walau aplikasi sudah ditutup.

## D. Kalau ada masalah

| Masalah | Yang dicoba |
|---|---|
| Pesan "Printer tidak merespons" | Pastikan printer **menyala**, dekat HP (di bawah 3 meter), kertas ada, lalu ketuk Cetak lagi. |
| Printer tidak muncul di daftar | Pasangkan dulu di **Pengaturan Bluetooth** HP, lalu ketuk ikon Bluetooth lagi. |
| Cetak terhenti di tengah | Matikan lalu nyalakan printer, ketuk Cetak lagi. |
| "Aplikasi sudah usang" | Minta APK terbaru dari admin dan pasang. |
| "Bentrok dengan paket yang sudah ada" atau "aplikasi tidak terpasang" | Hapus aplikasi lama dulu (lihat catatan di bagian A), lalu pasang lagi. |
| Izin tidak sengaja ditolak | **Pengaturan, lalu Aplikasi, lalu Kasukretan Petugas, lalu Izin**: nyalakan Kamera dan Perangkat sekitar. |

**Bantuan:** hubungi admin desa, `[nama dan nomor WhatsApp admin]`.
