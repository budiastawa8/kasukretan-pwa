# APK Kasukretan Petugas

Shell Android (Capacitor) untuk petugas lapangan. Aplikasi memuat PWA live di WebView dan mencetak struk lewat Bluetooth native (**SPP klasik + BLE**).

## Alur yang benar

Petugas di project ini memakai **app staf PWA** dengan peran `petugas`:

1. Buka APK → **pilih server desa** (jika belum dipilih)
2. Login di `/login` (akun petugas lapangan di desa itu)
3. Langsung ke **`/pengumpulan`**

Route `/petugas` (modul legacy) sudah dihapus; akses lama dialihkan ke `/login`.

## Multi-desa (satu APK, banyak Vercel/Turso)

APK **tidak** mengunci satu database. Setiap desa punya proyek Vercel (+ Turso) sendiri; petugas memilih URL server di layar awal.

1. Tambah / pilih URL `https://nama-proyek.vercel.app`
2. WebView membuka PWA desa itu (login & sesi terpisah per origin)
3. Di layar login APK: **Ganti desa / server** kembali ke pemilih lokal

Petugas mengisi **nama desa** dan **alamat aplikasi desa** (`https://nama-desa.vercel.app`) satu kali di layar awal. Setelah disimpan, APK langsung membuka halaman masuk desa itu pada pembukaan berikutnya. **Menambah desa baru tidak butuh APK baru**: cukup beri tahu petugas alamatnya. Pemilih hanya menerima alamat berakhiran `.vercel.app`; domain sendiri harus ditambahkan di `allowNavigation` (`mobile/petugas/capacitor.config.ts`) lalu APK dibangun ulang. `DEFAULTS` di `mobile/petugas/www/index.html` boleh diisi bila ingin daftar desa bawaan.

Daftar server disimpan di penyimpanan lokal shell (`localStorage` origin Capacitor). Jangan arahkan dua desa ke satu URL/Vercel yang sama.

Build tunggal-desa (tanpa pemilih), opsional:

```powershell
$env:PETUGAS_SERVER_URL = "https://proyek-desa.vercel.app"
npm run petugas:apk
```

## Prasyarat

- Node.js 20+
- **JDK 17 atau 21** untuk Gradle (JDK 25 tidak didukung Gradle 8.11 di template ini)
  - Set `JAVA_HOME` ke JDK tersebut sebelum `petugas:apk`
- [Android Studio](https://developer.android.com/studio) (SDK + platform tools)
- Variabel `ANDROID_HOME` / `ANDROID_SDK_ROOT` sudah di-set
- HP Android untuk sideload (izinkan *Install unknown apps*)
- Izin **Kamera** (scan QR) dan **Bluetooth** (cetak struk)

## Instal dependency shell

```powershell
cd mobile\petugas
npm install
npm --prefix plugins\thermal-printer run build
npx cap sync android
```

Dari root repo:

```powershell
npm run petugas:sync
```

## URL server

Default: **pemilih lokal** di `mobile/petugas/www` (tanpa `server.url` fixed).

Override build tunggal-desa: set `PETUGAS_SERVER_URL` sebelum sync/apk (lihat di atas).

Pastikan PWA yang di-deploy sudah berisi bridge Capacitor dan tombol **Ganti desa / server** di login.

## Build debug APK

```powershell
npm run petugas:apk
```

Hasil: `mobile/petugas/android/app/build/outputs/apk/debug/app-debug.apk`

Atau buka Android Studio:

```powershell
npm run petugas:open
```

lalu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## APK rilis (ditandatangani)

APK debug memakai keystore debug yang berbeda di tiap komputer, sehingga build dari komputer lain **tidak bisa menimpa** instalasi lama (HP harus di-uninstall dulu). Untuk dibagikan ke petugas, pakai APK rilis dengan satu keystore tetap.

1. Buat keystore **sekali saja** (simpan berkas dan kata sandinya di tempat aman, misalnya pengelola kata sandi + salinan cadangan; bila hilang, semua HP harus uninstall untuk memasang versi baru):

```powershell
keytool -genkeypair -v -keystore mobile\petugas\android\kasukretan-petugas.jks -alias petugas -keyalg RSA -keysize 2048 -validity 10000
```

2. Buat `mobile/petugas/android/keystore.properties` (sudah di-ignore Git, jangan di-commit):

```
storeFile=kasukretan-petugas.jks
storePassword=...
keyAlias=petugas
keyPassword=...
```

3. Bangun:

```powershell
npm run petugas:apk:release
```

Hasil: `mobile/petugas/android/app/build/outputs/apk/release/app-release.apk`. Naikkan `versionCode` di `android/app/build.gradle` setiap kali merilis APK baru.

## APK per desa (URL & nama desa tertanam)

Petugas tidak perlu mengisi nama desa/alamat server: buka app → langsung layar login.

1. Isi daftar desa di `mobile/petugas/desa.json` (`id` huruf kecil/angka, `nama`, `url` = `https://host` tanpa path).
2. Domain selain `*.vercel.app`, `kasukretan.net`, `*.kasukretan.net` harus ditambah ke `allowNavigation` di `mobile/petugas/capacitor.config.ts`.
3. Build (dari `mobile/petugas`, syarat sama dengan build debug/rilis):

```powershell
npm run apk:desa -- --id sidan
```
```powershell
npm run apk:desa -- --semua
```
```powershell
npm run apk:desa -- --id sidan --nama "Desa Sidan" --url https://sidan.vercel.app
```

Tambahkan `--release` untuk APK rilis (perlu `android/keystore.properties`, lihat bagian di atas).

- Hasil: `mobile/petugas/dist-apk/kasukretan-petugas-<id>-<versi>[-debug].apk`.
- `applicationId` jadi `id.kasukretan.petugas.<id>` dan nama app "Petugas <Nama Desa>", sehingga beberapa desa bisa terpasang di satu HP tanpa saling menimpa.
- Skrip menyetel `PETUGAS_SERVER_URL` saat `cap sync`, memakai `-PappId`/`-PappName` pada Gradle, lalu mengembalikan konfigurasi ke mode serbaguna.
- UI dimuat dari server desa, jadi pembaruan aplikasi sampai ke petugas tanpa pasang ulang. APK baru hanya perlu bila shell/plugin printer berubah (naikkan `versionCode`/`versionName`).
- APK serbaguna (pemilih server) tetap dipakai untuk desa baru/uji (`npm run apk`).
- Pembaruan APK hanya bisa menimpa versi lama bila ditandatangani keystore rilis yang sama; pakai satu keystore untuk semua desa.

## Pasang di HP petugas

1. Salin `app-debug.apk` ke HP.
2. Buka file → Install.
3. Buka **Kasukretan Petugas** → pilih / tambah server desa → login akun **petugas lapangan**.
4. Anda masuk ke halaman **Pengumpulan** (sama seperti PWA di Chrome).
5. Saat cetak struk: tap ikon **Bluetooth** sekali.
6. Pilih printer (daftar perangkat yang sudah di-pair sistem, atau hasil scan).
7. Izinkan akses Bluetooth / Kamera jika diminta.
8. Tap **Cetak**.

Printer tersimpan di aplikasi; cetak berikutnya menyambung ulang otomatis (termasuk setelah printer sleep).

## Pairing printer

1. Di **Pengaturan Bluetooth HP**, pair printer thermal dulu (PIN biasanya `0000` / `1234`).
2. Di app, tap ikon Bluetooth pada layar struk.
3. Transport dipilih otomatis: coba **SPP** dulu, lalu **BLE**.

## Troubleshooting

| Gejala | Cek |
|--------|-----|
| Halaman pilih desa terus muncul | Belum ada server aktif, atau dibuka lewat **Ganti desa / server** |
| Halaman fallback lama / kosong | Sync ulang APK; pastikan `www/index.html` pemilih ikut ter-bundle |
| Tidak bisa ganti desa dari login | Deploy PWA terbaru ke Vercel desa itu, lalu buka ulang login |
| “Izin Bluetooth” / kamera | Settings → Apps → Kasukretan Petugas → Permissions |
| SPP gagal, BLE OK | Normal untuk printer BLE-only |
| BLE gagal, “kanal tulis tidak dikenali” | Kemungkinan printer klasik SPP — pastikan sudah di-pair di sistem |
| Cetak terputus di tengah | App akan retry dengan chunk lebih kecil; nyalakan ulang printer bila perlu |
| Cadangan | Tombol PDF / dialog cetak browser tetap ada |

## Arsitektur singkat

- Pemilih server: aset lokal `mobile/petugas/www`
- UI & ESC/POS: PWA remote (`/login` → `/pengumpulan` → `/pengumpulan/struk`)
- Transport: plugin `ThermalPrinter` (Kotlin) di APK
- Browser Chrome tanpa APK: tetap memakai Web Bluetooth (BLE saja); tanpa pemilih server APK

## Pengumpulan offline

1. **Sebelum turun lapangan** (ada sinyal): buka *Pengumpulan* → kartu **Unduh data lapangan**. Paket berisi krama wilayah petugas, iuran aktif, dan riwayat pembayarannya (tanpa NIK/foto/password) disimpan di HP sebagai replika SQLite (sql.js, IndexedDB). Diperbarui otomatis bila lebih dari 24 jam.
2. **Tanpa sinyal**: cari krama / scan kartu, lihat sisa, catat pembayaran, cetak struk tetap jalan. Pembayaran masuk antrian (IndexedDB) dan langsung memotong sisa di replika agar tidak tercatat ganda.
3. **Ada sinyal lagi**: antrian terkirim otomatis (atau tombol *Kirim sekarang*). Bila sisa tagihan ternyata sudah berubah (mis. sudah dibayar jalur lain), pembayaran tetap tersimpan dan ditandai di tabel `pembayaran_perlu_dicek` — tampil di kartu **Perlu dicek** pada menu Setoran (admin/keuangan).
4. Keluar (logout) menghapus data lapangan dari HP, kecuali masih ada antrian yang belum terkirim.

Keterbatasan: hanya pembayaran belum disetor (`disetorLangsung = false`) yang bisa diantrikan; Dudukan bayar-sekaligus dengan keringanan butuh sinyal; hapus pembayaran butuh sinyal.

## Di luar v1

- Signing release / Play Store
- iOS
- Bundle aset offline penuh (aset PWA dicache service worker; uji cold-start offline di perangkat)
- Direktori pusat daftar desa (saat ini daftar diisi manual di HP)
