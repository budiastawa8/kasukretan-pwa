# Backup otomatis database desa

## Yang aktif sekarang: backup di komputer kantor

Setiap hari pukul **00:30**, Windows Task Scheduler (tugas **"Kasukretan Backup Harian"**) menyalin database setiap desa ke folder:

```
E:\Backup Kasukretan\
  harian\<desa>\<desa>-2026-12-03.db     disimpan 7 hari
  mingguan\<desa>\…                      tiap Minggu, disimpan 5 minggu
  bulanan\<desa>\…                       tiap tanggal 1, disimpan 1 tahun
  backup.log                             catatan setiap kali backup jalan
```

- Kalau komputer mati pukul 00:30, backup jalan **otomatis begitu komputer dinyalakan**.
- Berkas `.db` adalah database biasa: bisa langsung dipakai di **Pengaturan → Database → Restore database**.
- Berkas berisi data pribadi krama — simpan folder ini seperti dokumen penting. Agar aman bila komputer rusak, arahkan `folder` ke folder Google Drive / OneDrive di komputer ini.

### Mode satu berkas (hemat ruang)

Tambahkan `"satuBerkas": true` di `scripts\backup-lokal.local.json`. Setiap desa hanya punya satu berkas, `<folder>\<desa>\<desa>.db`, yang **ditimpa** tiap hari. Folder `harian`/`mingguan`/`bulanan` tidak dibuat lagi dan rotasi dilewati. Berkas lama baru diganti setelah salinan baru lolos pemeriksaan, jadi backup yang gagal tidak merusak yang sudah ada. Konsekuensinya, tidak ada riwayat: data yang salah dan sudah ter-backup tidak bisa dikembalikan ke hari sebelumnya.

### Panel Backup (cara termudah)

Klik dua kali **`Panel Backup.bat`** di folder proyek (atau `npm run panel-backup`). Browser terbuka di `http://127.0.0.1:4310` — hanya bisa diakses dari komputer ini. Dari sana: lihat status tiap desa, **Backup sekarang**, buka folder backup, pasang/matikan jadwal harian (Task Scheduler "Kasukretan Backup Harian"), serta tambah desa dan ubah folder/mode hemat ruang tanpa mengedit berkas. Token database disimpan di `scripts\backup-lokal.local.json` dan tidak pernah dikirim ke browser. Biarkan jendela hitam terbuka selama panel dipakai; backup terjadwal tetap jalan walau panel ditutup.

### Cek apakah backup berjalan

Buka `E:\Backup Kasukretan\backup.log`. Baris terakhir harus `SELESAI tanpa kesalahan` dengan tanggal hari ini atau kemarin. `GAGAL <desa>` berarti desa itu tidak ter-backup (biasanya token database kedaluwarsa atau internet putus).

### Menambah desa

Buka `scripts\backup-lokal.local.json` (tidak ikut GitHub) dan tambah satu baris per desa:

```json
{
  "folder": "E:\\Backup Kasukretan",
  "desa": [
    { "desa": "kasukretan-budiastawa", "env": ".env.turso" },
    { "desa": "baluk", "url": "libsql://nama-database-baluk.turso.io", "token": "eyJ..." }
  ]
}
```

- `env`: nama berkas `.env` di folder proyek yang berisi `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` desa itu, **atau**
- `url` + `token`: salin dari Turso (app.turso.tech → database desa → *Create Token*, pilih **Read only**).

Uji langsung: `npm run backup:lokal`.

### Menjalankan manual / mematikan

- Jalankan sekarang: Task Scheduler → *Kasukretan Backup Harian* → **Run**, atau `npm run backup:lokal`.
- Matikan: Task Scheduler → *Kasukretan Backup Harian* → **Disable**.

---

## Alternatif (belum dipakai): backup ke Cloudflare R2 lewat GitHub Actions

Workflow `.github/workflows/backup.yml` saat ini **dimatikan** di GitHub. Bila kelak ingin backup di luar komputer kantor: setiap hari pukul **00:00 WITA**, GitHub Actions (`.github/workflows/backup.yml`) menyalin database Turso setiap desa, mengompresnya, mengenkripsinya dengan **kata sandi khusus desa itu** (AES-256-GCM), lalu menyimpannya di **Cloudflare R2**.

```
GitHub Actions (terjadwal) ──baca──> Turso desa A, B, C, …
          │  kompres + enkripsi per desa
          └──unggah──> Cloudflare R2 ─ harian/   (disimpan 7 hari)
                                     ─ mingguan/ (Minggu, disimpan 35 hari)
                                     ─ bulanan/  (tanggal 1, disimpan 1 tahun)
```

- Satu desa gagal tidak menghentikan desa lain. Workflow ditandai **merah** dan GitHub mengirim email bila ada desa yang gagal.
- Berkas di R2 tidak bisa dibaca tanpa kata sandi desa. Kata sandi desa A tidak membuka backup desa B.
- Perkiraan ruang untuk 50 desa (±10 MB terkompres per desa, ±23 salinan per desa): ±11 GB.

## Setup (sekali)

### 1. Bucket Cloudflare R2

1. Masuk ke <https://dash.cloudflare.com> → **R2 Object Storage** → **Create bucket**, nama mis. `kasukretan-backup`. Biarkan akses publik **mati**.
2. Bucket → **Settings → Object lifecycle rules**, tambahkan tiga aturan *Delete objects*:

   | Prefix | Hapus setelah |
   |---|---|
   | `harian/` | 7 hari |
   | `mingguan/` | 35 hari |
   | `bulanan/` | 366 hari |

3. **R2 → Manage R2 API Tokens → Create API token**: izin **Object Read & Write**, batasi ke bucket ini saja. Catat **Access Key ID**, **Secret Access Key**, dan **Account ID**.

### 2. Token Turso khusus backup (per desa)

Buat token **read-only** agar kebocoran token backup tidak bisa mengubah data:

```powershell
turso db tokens create <nama-database-desa> --read-only
```

### 3. Kata sandi backup per desa

Buat kata sandi acak minimal 16 karakter untuk setiap desa, mis.:

```powershell
npm run jwt:secret
```

**Simpan juga di pengelola kata sandi Anda.** Tanpa kata sandi ini, backup tidak bisa dibuka.

### 4. GitHub Secrets

Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Isi |
|---|---|
| `R2_ACCOUNT_ID` | Account ID Cloudflare |
| `R2_BUCKET` | nama bucket, mis. `kasukretan-backup` |
| `R2_ACCESS_KEY_ID` | Access Key ID token R2 |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key token R2 |
| `BACKUP_DESA_JSON` | daftar desa (format di bawah) |
| `BACKUP_PASSPHRASE` | *(opsional)* kata sandi cadangan untuk desa yang tidak punya `passphrase` sendiri |

Format `BACKUP_DESA_JSON` (satu secret untuk semua desa):

```json
[
  { "desa": "baluk",   "url": "libsql://baluk-xxx.turso.io",   "token": "eyJ...", "passphrase": "..." },
  { "desa": "bbagung", "url": "libsql://bbagung-xxx.turso.io", "token": "eyJ...", "passphrase": "..." }
]
```

Menambah desa baru: tambahkan satu baris ke secret ini.

### 5. Uji sekali

Repo → **Actions → Backup database desa → Run workflow**. Pastikan hijau dan berkas muncul di bucket R2.

## Memulihkan (restore)

1. Unduh berkas dari bucket R2 (dashboard Cloudflare → bucket → folder desa → unduh), mis. `baluk-2026-12-03.db.gz.enc`.
2. Buka di komputer (kata sandi diminta di layar):

   ```powershell
   npm run backup:buka -- "baluk-2026-12-03.db.gz.enc"
   ```

   Hasilnya `baluk-2026-12-03.db`, database SQLite biasa.
3. Restore lewat aplikasi (**Pengaturan → Database → Restore database**), atau dari komputer:

   ```powershell
   npm run db:import -- "baluk-2026-12-03.db" --env=.env.baluk --force
   ```

## Backup lokal (tanpa R2)

Buat `scripts/backup-desa.local.json` (format sama dengan `BACKUP_DESA_JSON`, sudah diabaikan git), lalu:

```powershell
npm run backup -- --config=scripts/backup-desa.local.json
```

Berkas terenkripsi tersimpan di `backup/terenkripsi/`.
